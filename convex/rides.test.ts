/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { api } from './_generated/api';
import schema from './schema';
import { estimateTrip } from './trip';

const modules = import.meta.glob('./**/*.*s');
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const pickup = { address: 'City Hall', latitude: 37.7793, longitude: -122.4193 };
const dropoff = { address: '500 Castro St', latitude: 37.7607, longitude: -122.435 };
const trip = { pickup, dropoff, fareCents: estimateTrip(pickup, dropoff).fareCents };
const near = { latitude: 37.782, longitude: -122.4193, heading: 90 };
const further = { latitude: 37.79, longitude: -122.4193, heading: null };
const person = { firstName: 'Test', lastName: 'Person', phone: '4155550123' };

async function setup() {
  const t = convexTest(schema, modules);
  const rider = async (subject: string) => {
    const as = t.withIdentity({ subject });
    await as.mutation(api.users.completeOnboarding, { ...person, details: { role: 'rider', uses: [] } });
    return as;
  };
  const driver = async (subject: string, at: typeof near | typeof further, status = 'approved' as const) => {
    const as = t.withIdentity({ subject });
    const vehicle = { make: 'Toyota', model: 'Camry', year: 2022, color: 'Blue', plate: '8ABC123' };
    await as.mutation(api.users.completeOnboarding, {
      ...person,
      firstName: subject,
      details: { role: 'driver', vehicle, licenseNumber: 'TEST1234', shifts: [], confirmed: true },
    });
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query('drivers').collect()) await ctx.db.patch('drivers', row._id, { status });
    });
    await as.mutation(api.drivers.setOnline, { online: true });
    await as.mutation(api.drivers.shareLocation, at);
    return as;
  };
  const wait = async (ms: number) => {
    vi.advanceTimersByTime(ms + 5);
    await t.finishInProgressScheduledFunctions();
  };
  return { t, rider, driver, wait, ada: await rider('ada') };
}
type Person = Awaited<ReturnType<typeof setup>>['ada'];
const status = async (as: Person) => (await as.query(api.rides.current))?.status;
const take = async (as: Person) => as.mutation(api.rides.accept, { offerId: (await as.query(api.rides.offer))!.id });
const rideId = async (as: Person) => (await as.query(api.rides.current))!.id;
/** The ride and driver on this person's screen, which is what cancelling acts on. */
const seen = async (as: Person) => {
  const { id, driver } = (await as.query(api.rides.current))!;
  return { rideId: id, driverId: driver?.id ?? null };
};
const setStatus = (t: Awaited<ReturnType<typeof setup>>['t'], status: 'approved' | 'rejected') =>
  t.run(async (ctx) => {
    for (const row of await ctx.db.query('drivers').collect()) await ctx.db.patch('drivers', row._id, { status });
  });

test('a whole trip, live on both sides', async () => {
  const { ada, driver } = await setup();
  const sam = await driver('sam', near);
  await ada.mutation(api.rides.request, trip);
  expect(await status(ada)).toBe('searching');
  await take(sam);
  expect((await ada.query(api.rides.current))?.driver).toMatchObject({ firstName: 'sam', vehicle: { plate: '8ABC123' } });

  const id = await rideId(ada);
  expect(await ada.query(api.rides.driverLocation, { rideId: id })).toMatchObject(near);
  await sam.mutation(api.drivers.shareLocation, { ...near, latitude: 37.78, heading: -1 });
  expect(await ada.query(api.rides.driverLocation, { rideId: id })).toMatchObject({ latitude: 37.78, heading: 90 });

  for (const to of ['arrived', 'in_progress', 'completed'] as const) {
    await sam.mutation(api.rides.advance, { rideId: id, to });
    expect(await status(ada)).toBe(to);
  }
  expect(await ada.query(api.rides.driverLocation, { rideId: id })).toBeNull();
  await ada.mutation(api.rides.dismiss, { rideId: id });
  expect(await ada.query(api.rides.current)).toBeNull();
  expect(await status(sam)).toBe('completed');
  await sam.mutation(api.rides.dismiss, { rideId: id });
  expect(await sam.query(api.rides.current)).toBeNull();
});

test('asks the nearest driver first, then the next after a no or 15 seconds', async () => {
  const { ada, driver, wait } = await setup();
  const far = await driver('far', further);
  const close = await driver('close', near);
  await ada.mutation(api.rides.request, trip);
  expect(await far.query(api.rides.offer)).toBeNull();
  const first = (await close.query(api.rides.offer))!;
  await wait(15_000);
  expect(await close.query(api.rides.offer)).toBeNull();
  expect(await far.query(api.rides.offer)).not.toBeNull();
  await expect(close.mutation(api.rides.accept, { offerId: first.id })).rejects.toThrow('anymore');
  await far.mutation(api.rides.decline, { offerId: (await far.query(api.rides.offer))!.id });
  expect(await status(ada)).toBe('searching');
  expect(await close.query(api.rides.offer)).toBeNull(); // nobody is asked twice
});

test('skips drivers who are offline, far away, silent or busy', async () => {
  const { ada, rider, driver } = await setup();
  const offline = await driver('offline', near);
  await offline.mutation(api.drivers.setOnline, { online: false });
  await driver('away', { latitude: 38.5, longitude: -121.5, heading: null });
  await driver('silent', near);
  vi.advanceTimersByTime(61_000);
  const busy = await driver('busy', near);
  const bob = await rider('bob');
  await bob.mutation(api.rides.request, trip);
  await take(busy);
  await ada.mutation(api.rides.request, trip);
  for (const name of ['offline', 'away', 'silent', 'busy']) {
    expect(await ada.withIdentity({ subject: name }).query(api.rides.offer)).toBeNull();
  }
});

test('gives up after 3 minutes, and a driver who appears later is found', async () => {
  const { ada, driver, wait } = await setup();
  await ada.mutation(api.rides.request, trip);
  for (let i = 0; i < 18; i++) await wait(10_000);
  expect(await status(ada)).toBe('no_drivers');
  await ada.mutation(api.rides.request, trip); // "Try again"
  const late = await driver('late', near);
  await wait(10_000);
  expect(await late.query(api.rides.offer)).not.toBeNull();
});

test('one ride and one offer at a time', async () => {
  const { ada, rider, driver } = await setup();
  const sam = await driver('sam', near);
  await ada.mutation(api.rides.request, trip);
  await expect(ada.mutation(api.rides.request, trip)).rejects.toThrow('already have');
  const bob = await rider('bob');
  await bob.mutation(api.rides.request, trip);
  await take(sam);
  expect(await sam.query(api.rides.offer)).toBeNull();
  expect(await status(bob)).toBe('searching');
  await expect(sam.mutation(api.drivers.setOnline, { online: false })).rejects.toThrow('Finish');
});

test('cancelling', async () => {
  const { ada, driver } = await setup();
  const sam = await driver('sam', near);
  const kim = await driver('kim', further);
  await ada.mutation(api.rides.request, trip);
  await take(sam);
  // The driver backs out: the passenger keeps searching and the next driver is asked at once.
  await sam.mutation(api.rides.cancel, await seen(sam));
  expect(await ada.query(api.rides.current)).toMatchObject({ status: 'searching', lostDriver: true, driver: null });
  expect(await sam.query(api.rides.current)).toBeNull();
  await take(kim);
  // The passenger backs out: the driver is told.
  await ada.mutation(api.rides.cancel, await seen(ada));
  expect(await ada.query(api.rides.current)).toBeNull();
  expect(await status(kim)).toBe('cancelled');
  await kim.mutation(api.rides.dismiss, { rideId: await rideId(kim) });

  // Cancelling while an offer is out takes the offer away.
  const lee = await driver('lee', near);
  await ada.mutation(api.rides.request, trip);
  const asked = (await lee.query(api.rides.offer)) ? lee : (await sam.query(api.rides.offer)) ? sam : kim;
  const { id } = (await asked.query(api.rides.offer))!;
  await ada.mutation(api.rides.cancel, await seen(ada));
  expect(await asked.query(api.rides.offer)).toBeNull();
  await expect(asked.mutation(api.rides.accept, { offerId: id })).rejects.toThrow('anymore');
});

test('a silent driver can be replaced only after 2 minutes', async () => {
  const { ada, driver } = await setup();
  const sam = await driver('sam', near);
  await ada.mutation(api.rides.request, trip);
  await take(sam);
  const ride = await seen(ada);
  const id = ride.rideId;
  await expect(ada.mutation(api.rides.findAnotherDriver, ride)).rejects.toThrow('back online');
  await sam.mutation(api.rides.advance, { rideId: id, to: 'arrived' });
  await sam.mutation(api.rides.advance, { rideId: id, to: 'in_progress' });
  await expect(ada.mutation(api.rides.cancel, { ...ride, endTrip: true })).rejects.toThrow('started');
  await expect(sam.mutation(api.rides.cancel, ride)).rejects.toThrow('started');
  vi.advanceTimersByTime(120_005);
  await ada.mutation(api.rides.cancel, { ...ride, endTrip: true });
  expect(await status(sam)).toBe('cancelled');
});

test('steps can’t be skipped, and strangers and passengers can’t take them', async () => {
  const { t, ada, rider, driver } = await setup();
  const sam = await driver('sam', near);
  const eve = await rider('eve');
  const mal = await driver('mal', further);
  await ada.mutation(api.rides.request, trip);
  const { id: offerId } = (await sam.query(api.rides.offer))!;
  await expect(mal.mutation(api.rides.accept, { offerId })).rejects.toThrow('anymore');
  await take(sam);
  const id = await rideId(ada);
  await expect(sam.mutation(api.rides.advance, { rideId: id, to: 'completed' })).rejects.toThrow('changed');
  await expect(ada.mutation(api.rides.advance, { rideId: id, to: 'arrived' })).rejects.toThrow('Only the driver');
  for (const stranger of [eve, mal, t as unknown as Person]) {
    expect(await stranger.query(api.rides.driverLocation, { rideId: id })).toBeNull();
    expect(await stranger.query(api.rides.current)).toBeNull();
    await expect(stranger.mutation(api.rides.cancel, await seen(ada))).rejects.toThrow('anymore');
  }
  await expect(sam.mutation(api.rides.request, trip)).rejects.toThrow('Only passengers');
});

test('the server sets the price', async () => {
  const { t, ada } = await setup();
  await expect(ada.mutation(api.rides.request, { ...trip, fareCents: 1 })).rejects.toThrow('price changed');
  await expect(ada.mutation(api.rides.request, { ...trip, dropoff: pickup })).rejects.toThrow('too close');
  await ada.mutation(api.rides.request, { ...trip, fareCents: 999_999 });
  expect((await t.run((ctx) => ctx.db.query('rides').first()))?.fareCents).toBe(trip.fareCents);
  expect(estimateTrip(pickup, pickup).fareCents).toBe(700); // minimum
});

test('an offer lasts 15 seconds, but never past the end of the search', async () => {
  const { ada, driver, wait } = await setup();
  const sam = await driver('sam', near);
  await ada.mutation(api.rides.request, trip);
  const { id, expiresAt } = (await sam.query(api.rides.offer))!;
  expect((expiresAt - Date.now()) / 1000).toBeCloseTo(15, 1); // the test clock drifts by a millisecond
  await sam.mutation(api.rides.decline, { offerId: id });
  for (let i = 0; i < 16; i++) await wait(10_000);
  const late = await driver('late', near);
  await wait(10_000);
  const left = (await late.query(api.rides.offer))!.expiresAt - Date.now();
  expect(left).toBeGreaterThan(5000);
  expect(left).toBeLessThan(10_000);
  await wait(left);
  expect(await late.query(api.rides.offer)).toBeNull();
  expect(await status(ada)).toBe('no_drivers');
});

test('a driver who loses approval can’t take a trip, but can finish one and stop sharing', async () => {
  const { t, ada, driver } = await setup();
  const sam = await driver('sam', near);
  const latitude = async () => (await t.run((ctx) => ctx.db.query('driverLocations').first()))?.latitude;
  await ada.mutation(api.rides.request, trip);
  await setStatus(t, 'rejected');
  await expect(take(sam)).rejects.toThrow('right now');
  expect(await status(ada)).toBe('searching');
  await sam.mutation(api.drivers.shareLocation, { ...near, latitude: 37.1 });
  expect(await latitude()).toBe(near.latitude); // waiting: not kept

  await setStatus(t, 'approved');
  await take(sam);
  await setStatus(t, 'rejected');
  await sam.mutation(api.drivers.shareLocation, { ...near, latitude: 37.2 });
  expect(await latitude()).toBe(37.2); // the passenger still needs it
  const id = await rideId(sam);
  for (const to of ['arrived', 'in_progress', 'completed'] as const) await sam.mutation(api.rides.advance, { rideId: id, to });
  await sam.mutation(api.rides.dismiss, { rideId: id });
  await sam.mutation(api.drivers.setOnline, { online: false });
  expect((await sam.query(api.users.me))?.driver?.isOnline).toBe(false);
  await expect(sam.mutation(api.drivers.setOnline, { online: true })).rejects.toThrow('approved');
});

test('an old prompt can’t cancel another driver’s trip', async () => {
  const { ada, driver } = await setup();
  const sam = await driver('sam', near);
  const kim = await driver('kim', further);
  await ada.mutation(api.rides.request, trip);
  const searching = await seen(ada);
  await take(sam);
  await expect(ada.mutation(api.rides.cancel, searching)).rejects.toThrow('changed');
  const withSam = await seen(ada);
  await sam.mutation(api.rides.cancel, await seen(sam));
  await take(kim);
  await expect(ada.mutation(api.rides.cancel, withSam)).rejects.toThrow('changed');
  vi.advanceTimersByTime(120_005); // Kim goes silent
  await expect(ada.mutation(api.rides.findAnotherDriver, withSam)).rejects.toThrow('changed');

  const withKim = await seen(ada);
  await kim.mutation(api.rides.advance, { rideId: withKim.rideId, to: 'arrived' });
  await kim.mutation(api.rides.advance, { rideId: withKim.rideId, to: 'in_progress' });
  await expect(ada.mutation(api.rides.cancel, { ...withSam, endTrip: true })).rejects.toThrow('changed');
  await expect(ada.mutation(api.rides.cancel, withKim)).rejects.toThrow('started'); // asked before it started
  expect(await status(kim)).toBe('in_progress');
  await ada.mutation(api.rides.cancel, { ...withKim, endTrip: true });
  expect(await status(kim)).toBe('cancelled');
});

test('a cancelled driver is free at once, without closing the notice', async () => {
  const { ada, rider, driver } = await setup();
  const sam = await driver('sam', near);
  const bob = await rider('bob');
  await ada.mutation(api.rides.request, trip);
  await take(sam);
  await ada.mutation(api.rides.cancel, await seen(ada));
  await sam.mutation(api.drivers.setOnline, { online: false });
  await sam.mutation(api.drivers.setOnline, { online: true });
  await bob.mutation(api.rides.request, trip);
  expect(await status(sam)).toBe('cancelled');
  await take(sam);
  expect(await rideId(sam)).toBe(await rideId(bob)); // the new trip replaced the notice
  await bob.mutation(api.rides.cancel, await seen(bob));
  await sam.mutation(api.rides.dismiss, { rideId: await rideId(sam) });
  expect(await sam.query(api.rides.current)).toBeNull(); // and the old notice doesn't come back
});

test('closed apps don’t crowd out a driver who’s there', async () => {
  const { t, ada, driver } = await setup();
  await t.run(async (ctx) => {
    const gone = { firstName: 'Gone', lastName: 'Driver', phone: '+14155550123', role: 'driver' as const };
    const vehicle = { make: 'Toyota', model: 'Camry', year: 2022, color: 'Blue', plate: '8ABC123' };
    for (let i = 0; i < 501; i++) {
      const userId = await ctx.db.insert('users', { ...gone, tokenIdentifier: `gone-${i}` });
      await ctx.db.insert('drivers', { userId, vehicle, licenseNumber: 'X1234', shifts: [], status: 'approved', isOnline: true });
      await ctx.db.insert('driverLocations', { ...near, driverId: userId, updatedAt: Date.now() - 61_000 });
    }
  });
  const sam = await driver('sam', near);
  await ada.mutation(api.rides.request, trip);
  expect(await sam.query(api.rides.offer)).not.toBeNull();
});
