import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, type MutationCtx, type QueryCtx } from './_generated/server';
import { estimateTrip, milesBetween, OFFER_SECONDS } from './trip';

const SEARCH_MS = 3 * 60_000;
const RETRY_MS = 10_000;
const RADIUS_MILES = 5;
const FRESH_MS = 60_000;

export const locationOf = (ctx: QueryCtx, driverId: Id<'users'>) =>
  ctx.db
    .query('driverLocations')
    .withIndex('by_driver', (q) => q.eq('driverId', driverId))
    .unique();

export const driverOf = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('drivers')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique();

/** The ride on the driver's screen. Never more than one, because accepting a trip closes a cancelled one. */
export const openRideOf = (ctx: QueryCtx, driverId: Id<'users'>) =>
  ctx.db
    .query('rides')
    .withIndex('by_driver', (q) => q.eq('driverId', driverId).eq('driverOpen', true))
    .first();

/** Whether a ride keeps the driver from taking another. A cancelled one doesn't, even before they've seen the notice. */
export async function isBusy(ctx: QueryCtx, driverId: Id<'users'>) {
  const ride = await openRideOf(ctx, driverId);
  return !!ride && ride.status !== 'cancelled';
}

export const pendingOfferOf = (ctx: QueryCtx, driverId: Id<'users'>) =>
  ctx.db
    .query('offers')
    .withIndex('by_driver', (q) => q.eq('driverId', driverId).eq('status', 'pending'))
    .first();

/** Asks the closest free driver who hasn't been asked yet. Safe to call at any time. */
export async function offerNext(ctx: MutationCtx, rideId: Id<'rides'>) {
  const ride = await ctx.db.get('rides', rideId);
  if (ride?.status !== 'searching') return;
  const offers = await ctx.db
    .query('offers')
    .withIndex('by_ride', (q) => q.eq('rideId', rideId))
    .collect();
  if (offers.some((offer) => offer.status === 'pending')) return;

  const now = Date.now();
  const deadline = ride.searchingSince + SEARCH_MS;
  if (now >= deadline) {
    await ctx.db.patch('rides', rideId, { status: 'no_drivers', endedAt: now });
    return;
  }

  const asked = new Set(offers.map((offer) => offer.driverId));
  // Starts from phones heard from in the last minute, so closed apps never crowd out a driver who's there.
  // ponytail: reads every live driver, nearby or not. Use the geospatial component past about 200 at once.
  const live = await ctx.db
    .query('driverLocations')
    .withIndex('by_updated', (q) => q.gte('updatedAt', now - FRESH_MS))
    .collect();
  const nearby = live
    .map((location) => ({ driverId: location.driverId, location, miles: milesBetween(location, ride.pickup) }))
    .filter(({ driverId, miles }) => miles <= RADIUS_MILES && !asked.has(driverId))
    .sort((a, b) => a.miles - b.miles);

  for (const { driverId, location } of nearby) {
    const driver = await driverOf(ctx, driverId);
    if (!driver?.isOnline || driver.status !== 'approved') continue;
    if ((await isBusy(ctx, driverId)) || (await pendingOfferOf(ctx, driverId))) continue;
    const expiresAt = Math.min(now + OFFER_SECONDS * 1000, deadline);
    const offerId = await ctx.db.insert('offers', {
      rideId,
      driverId,
      status: 'pending',
      pickupMiles: estimateTrip(location, ride.pickup).miles,
      expiresAt,
    });
    await ctx.scheduler.runAfter(expiresAt - now, internal.dispatch.expire, { offerId });
    return;
  }
  await ctx.scheduler.runAfter(RETRY_MS, internal.dispatch.retry, { rideId, since: ride.searchingSince });
}

/** The driver said no, ran out of time or went offline. */
export async function pass(ctx: MutationCtx, offer: Doc<'offers'>) {
  await ctx.db.patch('offers', offer._id, { status: 'passed' });
  await offerNext(ctx, offer.rideId);
}

/** Takes the driver off a ride that hasn't started and looks for another one. */
export async function release(ctx: MutationCtx, ride: Doc<'rides'>) {
  await ctx.db.patch('rides', ride._id, {
    status: 'searching',
    driverId: undefined,
    driverOpen: false,
    lostDriver: true,
    searchingSince: Date.now(),
    acceptedAt: undefined,
    arrivedAt: undefined,
  });
  await offerNext(ctx, ride._id);
}

export const expire = internalMutation({
  args: { offerId: v.id('offers') },
  handler: async (ctx, { offerId }) => {
    const offer = await ctx.db.get('offers', offerId);
    if (offer?.status === 'pending') await pass(ctx, offer);
  },
});

export const retry = internalMutation({
  args: { rideId: v.id('rides'), since: v.number() },
  handler: async (ctx, { rideId, since }) => {
    const ride = await ctx.db.get('rides', rideId);
    // A newer search has its own retries.
    if (ride?.searchingSince === since) await offerNext(ctx, rideId);
  },
});
