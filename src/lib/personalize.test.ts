import { expect, test } from 'vitest';

import { greeting, isPlannedShift, suggestTrip } from './personalize';

const at = (day: number, hour: number) => new Date(2026, 11, day, hour); // Dec 21, 2026 is a Monday

test('suggests the trip that fits the time and what they ride for', () => {
  expect(suggestTrip(['commute'], at(21, 8))?.to).toBe('work');
  expect(suggestTrip(['commute'], at(21, 17))?.to).toBe('home');
  expect(suggestTrip(['commute'], at(26, 8))).toBeNull(); // Saturday
  expect(suggestTrip(['commute', 'nights'], at(21, 23))?.icon).toBe('nights');
  expect(suggestTrip(['airport'], at(21, 13))?.icon).toBe('airport');
  expect(suggestTrip([], at(21, 8))).toBeNull();
});

test('knows a driver’s planned hours, including past midnight', () => {
  expect(isPlannedShift(['nights'], at(21, 23))).toBe(true);
  expect(isPlannedShift(['nights'], at(21, 3))).toBe(true);
  expect(isPlannedShift(['nights'], at(21, 5))).toBe(false);
  expect(isPlannedShift(['mornings'], at(21, 2))).toBe(false);
  expect(isPlannedShift(['weekends'], at(26, 12))).toBe(true);
  expect(isPlannedShift(['weekends'], at(21, 12))).toBe(false);
});

test('greets by time of day', () => {
  expect([2, 8, 13, 19].map((hour) => greeting(at(21, hour)))).toEqual([
    'Good evening', 'Good morning', 'Good afternoon', 'Good evening',
  ]);
});
