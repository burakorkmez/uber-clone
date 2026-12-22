import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { driverOf, locationOf, offerNext, openRideOf, pass, pendingOfferOf, release } from './dispatch';
import { place } from './schema';
import { checkTrip, DRIVER_LOST_SECONDS, estimateTrip } from './trip';
import { cleanPlace, currentUser } from './users';

const CHANGED = 'This ride has changed. Check the screen and try again.';
const ENDED = ['completed', 'cancelled', 'no_drivers'];

const openRideOfRider = (ctx: QueryCtx, riderId: Id<'users'>) =>
  ctx.db
    .query('rides')
    .withIndex('by_rider', (q) => q.eq('riderId', riderId).eq('riderOpen', true))
    .first();

/** The ride and which side of it the caller is on. Anyone else is told it doesn't exist. */
async function myRide(ctx: QueryCtx, rideId: Id<'rides'>) {
  const { user } = await currentUser(ctx);
  const ride = user && (await ctx.db.get('rides', rideId));
  if (ride && ride.riderId === user._id) return { ride, side: 'rider' as const };
  if (ride && ride.driverId === user._id) return { ride, side: 'driver' as const };
  throw new ConvexError('That ride isn’t available anymore.');
}

async function isDriverLost(ctx: QueryCtx, ride: Doc<'rides'>) {
  const location = ride.driverId && (await locationOf(ctx, ride.driverId));
  return !location || Date.now() - location.updatedAt >= DRIVER_LOST_SECONDS * 1000;
}

/** The ride on this person's screen, or null. */
export const current = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await currentUser(ctx);
    if (!user) return null;
    const ride = await (user.role === 'driver' ? openRideOf(ctx, user._id) : openRideOfRider(ctx, user._id));
    if (!ride) return null;
    const rider = await ctx.db.get('users', ride.riderId);
    const driver = ride.driverId && (await ctx.db.get('users', ride.driverId));
    const profile = driver && (await driverOf(ctx, driver._id));
    return {
      id: ride._id,
      status: ride.status,
      pickup: ride.pickup,
      dropoff: ride.dropoff,
      miles: ride.miles,
      minutes: ride.minutes,
      fareCents: ride.fareCents,
      lostDriver: ride.lostDriver,
      riderName: rider?.firstName ?? 'your passenger',
      driver: driver && profile ? { id: driver._id, firstName: driver.firstName, vehicle: profile.vehicle } : null,
    };
  },
});

/** Where the driver is. Only for the passenger, and only while the ride is on. */
export const driverLocation = query({
  args: { rideId: v.id('rides') },
  handler: async (ctx, { rideId }) => {
    const { user } = await currentUser(ctx);
    const ride = user && (await ctx.db.get('rides', rideId));
    if (!ride || ride.riderId !== user._id || !ride.driverId) return null;
    if (ENDED.includes(ride.status)) return null;
    const location = await locationOf(ctx, ride.driverId);
    if (!location) return null;
    const { latitude, longitude, heading, updatedAt } = location;
    return { latitude, longitude, heading, updatedAt };
  },
});

/** The time here, for phones whose clock is wrong. A mutation, because query results are cached. */
export const serverTime = mutation({ args: {}, handler: async () => Date.now() });

/** The trip this driver is being asked to take, or null. */
export const offer = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await currentUser(ctx);
    const pending = user && (await pendingOfferOf(ctx, user._id));
    const ride = pending && (await ctx.db.get('rides', pending.rideId));
    if (!ride) return null;
    const { pickup, dropoff, miles, minutes, fareCents } = ride;
    const { _id, pickupMiles, expiresAt } = pending;
    return { id: _id, pickup, dropoff, miles, minutes, fareCents, pickupMiles, expiresAt };
  },
});

export const request = mutation({
  args: { pickup: place, dropoff: place, fareCents: v.number() },
  handler: async (ctx, args) => {
    const { user } = await currentUser(ctx);
    if (user?.role !== 'rider') throw new ConvexError('Only passengers can request a ride.');
    const open = await openRideOfRider(ctx, user._id);
    if (open && !ENDED.includes(open.status)) throw new ConvexError('You already have a ride.');

    const pickup = cleanPlace(args.pickup);
    const dropoff = cleanPlace(args.dropoff);
    const problem = checkTrip(pickup, dropoff);
    if (problem) throw new ConvexError(problem);
    const trip = estimateTrip(pickup, dropoff);
    // The price always comes from here. Only stop if it's higher than the one they agreed to.
    if (!(trip.fareCents <= args.fareCents + 50)) {
      throw new ConvexError('The price changed. Check it and request again.');
    }

    if (open) await ctx.db.patch('rides', open._id, { riderOpen: false });
    const rideId = await ctx.db.insert('rides', {
      riderId: user._id,
      status: 'searching',
      pickup,
      dropoff,
      ...trip,
      searchingSince: Date.now(),
      lostDriver: false,
      riderOpen: true,
      driverOpen: false,
    });
    await offerNext(ctx, rideId);
  },
});

async function myOffer(ctx: MutationCtx, offerId: Id<'offers'>) {
  const { user } = await currentUser(ctx);
  const found = user && (await ctx.db.get('offers', offerId));
  if (!found || found.driverId !== user._id) throw new ConvexError('That trip isn’t available anymore.');
  return found;
}

export const accept = mutation({
  args: { offerId: v.id('offers') },
  handler: async (ctx, { offerId }) => {
    const found = await myOffer(ctx, offerId);
    if (found.status === 'accepted') return; // a retry after a dropped connection
    const ride = await ctx.db.get('rides', found.rideId);
    const open = await openRideOf(ctx, found.driverId);
    const free = !open || open.status === 'cancelled';
    if (found.status !== 'pending' || Date.now() > found.expiresAt || ride?.status !== 'searching' || !free) {
      throw new ConvexError('That trip isn’t available anymore.');
    }
    // They may have lost their approval since the offer went out.
    if ((await driverOf(ctx, found.driverId))?.status !== 'approved') throw new ConvexError('You can’t take trips right now.');
    if (open) await ctx.db.patch('rides', open._id, { driverOpen: false });
    await ctx.db.patch('offers', offerId, { status: 'accepted' });
    await ctx.db.patch('rides', ride._id, {
      status: 'accepted',
      driverId: found.driverId,
      driverOpen: true,
      lostDriver: false,
      acceptedAt: Date.now(),
    });
  },
});

export const decline = mutation({
  args: { offerId: v.id('offers') },
  handler: async (ctx, { offerId }) => {
    const found = await myOffer(ctx, offerId);
    if (found.status === 'pending') await pass(ctx, found);
  },
});

/** The driver moves the ride one step forward. */
export const advance = mutation({
  args: {
    rideId: v.id('rides'),
    to: v.union(v.literal('arrived'), v.literal('in_progress'), v.literal('completed')),
  },
  handler: async (ctx, { rideId, to }) => {
    const { ride, side } = await myRide(ctx, rideId);
    if (side !== 'driver') throw new ConvexError('Only the driver can do that.');
    if (ride.status === to) return;
    const from = { arrived: 'accepted', in_progress: 'arrived', completed: 'in_progress' }[to];
    if (ride.status !== from) throw new ConvexError(CHANGED);
    const time = { arrived: 'arrivedAt', in_progress: 'startedAt', completed: 'endedAt' }[to];
    await ctx.db.patch('rides', rideId, { status: to, [time]: Date.now() });
  },
});

/** The driver on the person's screen when they decided. Nobody drives the same ride twice, so this names one assignment. */
const seenDriver = v.union(v.id('users'), v.null());

/** Passenger: ends the ride. Driver: hands it back, and we look for someone else. */
export const cancel = mutation({
  args: {
    rideId: v.id('rides'),
    driverId: seenDriver,
    endTrip: v.optional(v.boolean()), // they were asked about ending a trip that had started
  },
  handler: async (ctx, { rideId, driverId, endTrip }) => {
    const { ride, side } = await myRide(ctx, rideId);
    if (ride.status === 'cancelled') return;
    if ((ride.driverId ?? null) !== driverId) throw new ConvexError(CHANGED);
    const started = !['searching', 'accepted', 'arrived'].includes(ride.status);
    if (side === 'driver') {
      if (started) throw new ConvexError('You can’t cancel after the trip has started.');
      return release(ctx, ride);
    }
    // Otherwise a driver whose phone died would leave the passenger stuck in the trip.
    if (started && !(endTrip && ride.status === 'in_progress' && (await isDriverLost(ctx, ride)))) {
      throw new ConvexError('You can’t cancel after the trip has started.');
    }
    await ctx.db.patch('rides', rideId, { status: 'cancelled', riderOpen: false, endedAt: Date.now() });
    const offers = await ctx.db
      .query('offers')
      .withIndex('by_ride', (q) => q.eq('rideId', rideId))
      .collect();
    for (const { _id, status } of offers) {
      if (status === 'pending') await ctx.db.patch('offers', _id, { status: 'passed' });
    }
  },
});

/** For a passenger whose driver went silent before pickup. */
export const findAnotherDriver = mutation({
  args: { rideId: v.id('rides'), driverId: seenDriver },
  handler: async (ctx, { rideId, driverId }) => {
    const { ride, side } = await myRide(ctx, rideId);
    if ((ride.driverId ?? null) !== driverId) throw new ConvexError(CHANGED);
    if (side !== 'rider' || !['accepted', 'arrived'].includes(ride.status) || !(await isDriverLost(ctx, ride))) {
      throw new ConvexError('Your driver is back online.');
    }
    await release(ctx, ride);
  },
});

/** Takes a finished ride off this person's screen. */
export const dismiss = mutation({
  args: { rideId: v.id('rides') },
  handler: async (ctx, { rideId }) => {
    const { ride, side } = await myRide(ctx, rideId);
    if (!ENDED.includes(ride.status)) throw new ConvexError('This ride isn’t finished yet.');
    await ctx.db.patch('rides', rideId, side === 'rider' ? { riderOpen: false } : { driverOpen: false });
  },
});
