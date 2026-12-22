import { ConvexError, v } from 'convex/values';

import { mutation, type QueryCtx } from './_generated/server';
import { locationOf, openRideOf, pass, pendingOfferOf } from './dispatch';
import { currentUser } from './users';

async function currentDriver(ctx: QueryCtx) {
  const { user } = await currentUser(ctx);
  const driver =
    user &&
    (await ctx.db
      .query('drivers')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .unique());
  if (!driver) throw new ConvexError('Only drivers can do that.');
  return driver;
}

// Stays online if the app is closed, but drivers without a recent location get no offers.
export const setOnline = mutation({
  args: { online: v.boolean() },
  handler: async (ctx, { online }) => {
    const driver = await currentDriver(ctx);
    if (driver.status !== 'approved') throw new ConvexError('You can go online once you’re approved.');
    if (!online && (await openRideOf(ctx, driver.userId))) throw new ConvexError('Finish your trip first.');
    await ctx.db.patch('drivers', driver._id, { isOnline: online });
    const offer = !online && (await pendingOfferOf(ctx, driver.userId));
    if (offer) await pass(ctx, offer);
  },
});

/** Called every few seconds by an online driver's phone. */
export const shareLocation = mutation({
  args: { latitude: v.number(), longitude: v.number(), heading: v.union(v.number(), v.null()) },
  handler: async (ctx, { latitude, longitude, heading }) => {
    const driver = await currentDriver(ctx);
    if (!driver.isOnline) return; // a last update that crossed paths with going offline
    if (!(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) throw new ConvexError('Bad location.');
    const last = await locationOf(ctx, driver.userId);
    // Phones report no heading while standing still, so the car keeps facing the way it was.
    const facing = heading !== null && heading >= 0 && heading <= 360 ? heading : (last?.heading ?? 0);
    const row = { driverId: driver.userId, latitude, longitude, heading: facing, updatedAt: Date.now() };
    if (last) await ctx.db.replace('driverLocations', last._id, row);
    else await ctx.db.insert('driverLocations', row);
  },
});
