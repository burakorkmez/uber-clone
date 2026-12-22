import type { Coords } from '@/convex/trip';

/** The same angle between -180 and 180. For a difference, that's the short way round. */
export const wrapDegrees = (degrees: number) => ((((degrees % 360) + 540) % 360) - 180);

/** A map region with room around both points. */
export function regionAround(a: Coords, b: Coords) {
  const across = wrapDegrees(b.longitude - a.longitude);
  const span = (difference: number) => Math.max(0.006, Math.abs(difference) * 1.7);
  return {
    latitude: (a.latitude + b.latitude) / 2,
    longitude: wrapDegrees(a.longitude + across / 2),
    latitudeDelta: span(b.latitude - a.latitude),
    longitudeDelta: span(across),
  };
}
