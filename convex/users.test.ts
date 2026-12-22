/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { expect, test } from 'vitest';

import { api } from './_generated/api';
import schema from './schema';
import { checkYear, normalizePhone } from './validation';

const modules = import.meta.glob('./**/*.*s');
const setup = () => convexTest(schema, modules);

const person = { firstName: ' Ada ', lastName: 'Lovelace', phone: '(415) 555-0123' };
const home = { address: '1 Market St', latitude: 37.79, longitude: -122.39 };
const rider = { ...person, details: { role: 'rider' as const, uses: ['commute' as const], home } };
const car = { make: 'Toyota', model: 'Camry', year: new Date().getFullYear() - 2, color: 'Black', plate: '8abc 123' };
const driverDetails = {
  role: 'driver' as const,
  vehicle: car,
  licenseNumber: 'd1234567',
  shifts: ['evenings' as const],
  confirmed: true,
};
const driver = { ...person, details: driverDetails };

test('signed-out people have no record and can’t create one', async () => {
  const t = setup();
  expect(await t.query(api.users.me)).toBeNull();
  await expect(t.mutation(api.users.completeOnboarding, rider)).rejects.toThrow('Sign in first');
});

test('a passenger’s answers are cleaned and saved once', async () => {
  const t = setup();
  const ada = t.withIdentity({ subject: 'ada' });
  await ada.mutation(api.users.completeOnboarding, rider);
  await ada.mutation(api.users.completeOnboarding, rider);
  expect(await t.run((ctx) => ctx.db.query('users').collect())).toHaveLength(1);
  expect(await ada.query(api.users.me)).toMatchObject({
    role: 'rider',
    firstName: 'Ada',
    phone: '+14155550123',
    uses: ['commute'],
    home,
    driver: null,
  });
  await expect(ada.mutation(api.users.completeOnboarding, driver)).rejects.toThrow('already');
  expect(await t.withIdentity({ subject: 'grace' }).query(api.users.me)).toBeNull();
});

test('a driver waits for approval, and never gets the license number back', async () => {
  const t = setup();
  const sam = t.withIdentity({ subject: 'sam' });
  await sam.mutation(api.users.completeOnboarding, driver);
  const me = await sam.query(api.users.me);
  expect(me?.driver).toMatchObject({ status: 'pending', isOnline: false, vehicle: { plate: '8ABC123' } });
  expect(JSON.stringify(me)).not.toContain('D1234567');

  await expect(sam.mutation(api.drivers.setOnline, { online: true })).rejects.toThrow('approved');
  await t.run(async (ctx) => {
    const row = await ctx.db.query('drivers').first();
    await ctx.db.patch(row!._id, { status: 'approved' });
  });
  await sam.mutation(api.drivers.setOnline, { online: true });
  expect((await sam.query(api.users.me))?.driver?.isOnline).toBe(true);
});

test('bad answers create nothing', async () => {
  const t = setup();
  const sam = t.withIdentity({ subject: 'sam' });
  const send = (args: typeof driver) => sam.mutation(api.users.completeOnboarding, args);
  await expect(send({ ...driver, phone: '12345' })).rejects.toThrow('phone');
  await expect(send({ ...driver, firstName: '  ' })).rejects.toThrow('name');
  await expect(send({ ...driver, details: { ...driverDetails, confirmed: false } })).rejects.toThrow('Confirm');
  const old = { ...driverDetails, vehicle: { ...car, year: 1998 } };
  await expect(send({ ...driver, details: old })).rejects.toThrow('or newer');
  expect(await t.run((ctx) => ctx.db.query('users').collect())).toHaveLength(0);
});

test('each role is kept to its own actions', async () => {
  const t = setup();
  const ada = t.withIdentity({ subject: 'ada' });
  const sam = t.withIdentity({ subject: 'sam' });
  await ada.mutation(api.users.completeOnboarding, rider);
  await sam.mutation(api.users.completeOnboarding, driver);
  await expect(ada.mutation(api.drivers.setOnline, { online: true })).rejects.toThrow('Only drivers');
  await expect(sam.mutation(api.users.savePlace, { kind: 'home', place: home })).rejects.toThrow('Only passengers');
  await ada.mutation(api.users.savePlace, { kind: 'work', place: { ...home, address: '2 Main St' } });
  expect((await ada.query(api.users.me))?.work?.address).toBe('2 Main St');
});

test('phone and car year rules', () => {
  expect(normalizePhone('+1 (415) 555-0123')).toBe('+14155550123');
  expect(normalizePhone('015 555 0123')).toBeNull();
  expect(checkYear(2011, 2026)).toBeNull();
  expect(checkYear(2010, 2026)).toContain('2011');
  expect(checkYear(NaN, 2026)).not.toBeNull();
});
