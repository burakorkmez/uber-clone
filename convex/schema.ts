import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const place = v.object({ address: v.string(), latitude: v.number(), longitude: v.number() });

/** What a passenger mostly rides for. Shapes their home screen. */
export const rideUse = v.union(
  v.literal('commute'),
  v.literal('nights'),
  v.literal('airport'),
  v.literal('errands'),
);

/** When a driver plans to drive. A guide, not a commitment. */
export const shift = v.union(
  v.literal('mornings'),
  v.literal('days'),
  v.literal('evenings'),
  v.literal('nights'),
  v.literal('weekends'),
);

export const vehicle = v.object({
  make: v.string(),
  model: v.string(),
  year: v.number(),
  color: v.string(),
  plate: v.string(),
});

/**
 * searching -> accepted -> arrived -> in_progress -> completed
 * searching -> no_drivers, accepted/arrived -> searching (driver cancelled or lost), any of the first three -> cancelled
 */
export const rideStatus = v.union(
  v.literal('searching'),
  v.literal('accepted'),
  v.literal('arrived'),
  v.literal('in_progress'),
  v.literal('completed'),
  v.literal('cancelled'),
  v.literal('no_drivers'),
);

export default defineSchema({
  // Created when onboarding finishes, so having a record means being onboarded.
  users: defineTable({
    tokenIdentifier: v.string(), // Clerk's issuer and user ID, from the verified token
    role: v.union(v.literal('rider'), v.literal('driver')),
    firstName: v.string(),
    lastName: v.string(),
    phone: v.string(), // +1XXXXXXXXXX, not verified yet
    imageUrl: v.optional(v.string()),
    uses: v.optional(v.array(rideUse)),
    home: v.optional(place),
    work: v.optional(place),
  }).index('by_token', ['tokenIdentifier']),

  drivers: defineTable({
    userId: v.id('users'),
    vehicle,
    licenseNumber: v.string(), // for the review only, never sent to the app
    shifts: v.array(shift),
    // Changed by hand in the Convex dashboard for now.
    status: v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected')),
    isOnline: v.boolean(),
  }).index('by_user', ['userId']),

  // One row per driver, kept apart from `drivers` because it changes every few seconds.
  driverLocations: defineTable({
    driverId: v.id('users'),
    latitude: v.number(),
    longitude: v.number(),
    heading: v.number(), // degrees clockwise from north
    updatedAt: v.number(),
  })
    .index('by_driver', ['driverId'])
    .index('by_updated', ['updatedAt']),

  rides: defineTable({
    riderId: v.id('users'),
    driverId: v.optional(v.id('users')),
    status: rideStatus,
    pickup: place,
    dropoff: place,
    miles: v.number(),
    minutes: v.number(),
    fareCents: v.number(),
    searchingSince: v.number(),
    lostDriver: v.boolean(), // a driver cancelled or went silent, so we're searching again
    // Whether each person still has this ride on screen. Stays on after the end until they tap Done.
    riderOpen: v.boolean(),
    driverOpen: v.boolean(),
    acceptedAt: v.optional(v.number()),
    arrivedAt: v.optional(v.number()),
    startedAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
  })
    .index('by_rider', ['riderId', 'riderOpen'])
    .index('by_driver', ['driverId', 'driverOpen']),

  offers: defineTable({
    rideId: v.id('rides'),
    driverId: v.id('users'),
    status: v.union(v.literal('pending'), v.literal('accepted'), v.literal('passed')),
    pickupMiles: v.number(),
    expiresAt: v.number(),
  })
    .index('by_ride', ['rideId'])
    .index('by_driver', ['driverId', 'status']),
});
