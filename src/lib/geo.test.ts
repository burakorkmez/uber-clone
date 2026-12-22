import { expect, test } from 'vitest';

import { regionAround, wrapDegrees } from './geo';

test('angles take the short way round', () => {
  expect(wrapDegrees(350)).toBe(-10);
  expect(wrapDegrees(-190)).toBe(170);
  expect(wrapDegrees(-122.4193)).toBeCloseTo(-122.4193, 9);
});

test('the map frames both points, even across the date line', () => {
  const city = regionAround({ latitude: 37.7, longitude: -122.4 }, { latitude: 37.8, longitude: -122.5 });
  expect(city.longitude).toBeCloseTo(-122.45);
  expect(city.longitudeDelta).toBeCloseTo(0.17);
  const fiji = regionAround({ latitude: -17, longitude: 179.9 }, { latitude: -17, longitude: -179.9 });
  expect(Math.abs(fiji.longitude)).toBeCloseTo(180);
  expect(fiji.longitudeDelta).toBeCloseTo(0.34);
});
