import { ConvexError, v, type Infer } from 'convex/values';

import { mutation, query, type QueryCtx } from './_generated/server';
import { place, rideUse, shift, vehicle } from './schema';
import {
  checkCarText,
  checkLicense,
  checkName,
  checkPlate,
  checkYear,
  cleanCode,
  normalizePhone,
} from './validation';

/** The signed-in person and their record. Always from the token, never an argument. */
export async function currentUser(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return { identity: null, user: null };
  const user = await ctx.db
    .query('users')
    .withIndex('by_token', (q) => q.eq('tokenIdentifier', identity.tokenIdentifier))
    .unique();
  return { identity, user };
}

/** Null until onboarding is finished. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await currentUser(ctx);
    if (!user) return null;
    const driver = await ctx.db
      .query('drivers')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .unique();
    return {
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      uses: user.uses ?? [],
      home: user.home,
      work: user.work,
      driver: driver && {
        vehicle: driver.vehicle,
        shifts: driver.shifts,
        status: driver.status,
        isOnline: driver.isOnline,
      },
    };
  },
});

function reject(message: string | null) {
  if (message) throw new ConvexError(message);
}

export function cleanPlace(value: Infer<typeof place>) {
  const address = value.address.trim().slice(0, 200);
  if (!address || !(Math.abs(value.latitude) <= 90) || !(Math.abs(value.longitude) <= 180)) {
    throw new ConvexError('That address didn’t work. Choose it again.');
  }
  return { ...value, address };
}

/** Saves all the answers at once and creates the account. The role can't be changed afterwards. */
export const completeOnboarding = mutation({
  args: {
    firstName: v.string(),
    lastName: v.string(),
    phone: v.string(),
    details: v.union(
      v.object({
        role: v.literal('rider'),
        uses: v.array(rideUse),
        home: v.optional(place),
        work: v.optional(place),
      }),
      v.object({
        role: v.literal('driver'),
        vehicle,
        licenseNumber: v.string(),
        shifts: v.array(shift),
        confirmed: v.boolean(), // 21 or older, valid license, insured car
      }),
    ),
  },
  handler: async (ctx, { firstName, lastName, phone, details }) => {
    const { identity, user } = await currentUser(ctx);
    if (!identity) throw new ConvexError('Sign in first.');
    if (user) {
      if (user.role !== details.role) throw new ConvexError(`You’re already signed up as a ${user.role === 'rider' ? 'passenger' : 'driver'}.`);
      return; // a repeated tap or a retry after a dropped connection
    }

    reject(checkName(firstName) ?? checkName(lastName));
    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone) throw new ConvexError('That isn’t a US phone number. Check the digits.');
    const base = {
      tokenIdentifier: identity.tokenIdentifier,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: cleanPhone,
      imageUrl: identity.pictureUrl,
    };

    if (details.role === 'rider') {
      await ctx.db.insert('users', {
        ...base,
        role: 'rider',
        uses: [...new Set(details.uses)],
        home: details.home && cleanPlace(details.home),
        work: details.work && cleanPlace(details.work),
      });
      return;
    }

    const car = details.vehicle;
    reject(checkCarText(car.make) ?? checkCarText(car.model) ?? checkCarText(car.color));
    reject(checkYear(car.year) ?? checkPlate(car.plate) ?? checkLicense(details.licenseNumber));
    if (!details.confirmed) throw new ConvexError('Confirm the driver requirements first.');
    const userId = await ctx.db.insert('users', { ...base, role: 'driver' });
    await ctx.db.insert('drivers', {
      userId,
      vehicle: {
        make: car.make.trim(),
        model: car.model.trim(),
        year: car.year,
        color: car.color.trim(),
        plate: cleanCode(car.plate),
      },
      licenseNumber: cleanCode(details.licenseNumber),
      shifts: [...new Set(details.shifts)],
      status: 'pending',
      isOnline: false,
    });
  },
});

/** Saves or replaces a passenger's Home or Work. */
export const savePlace = mutation({
  args: { kind: v.union(v.literal('home'), v.literal('work')), place },
  handler: async (ctx, args) => {
    const { user } = await currentUser(ctx);
    if (user?.role !== 'rider') throw new ConvexError('Only passengers can save places.');
    await ctx.db.patch(user._id, { [args.kind]: cleanPlace(args.place) });
  },
});
