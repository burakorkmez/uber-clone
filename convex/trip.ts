// Distance, time and price. Shared by the app (what people see) and the server (what counts).

export type Coords = { latitude: number; longitude: number };

/** Straight-line miles between two points. */
export function milesBetween(a: Coords, b: Coords) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

const ROAD_FACTOR = 1.3; // city streets are about 30% longer than a straight line
const CITY_MPH = 18;

/**
 * ponytail: an estimate from the straight-line distance, so it can't see rivers or traffic.
 * Swap in Google Routes (step 3 in plan.md) once there's an API key.
 */
export function estimateTrip(from: Coords, to: Coords) {
  const miles = milesBetween(from, to) * ROAD_FACTOR;
  const minutes = Math.max(1, Math.round((miles / CITY_MPH) * 60));
  const fareCents = Math.max(700, Math.round(250 + 150 * miles + 25 * minutes));
  return { miles, minutes, fareCents };
}

export const MIN_TRIP_MILES = 0.1;
export const MAX_TRIP_MILES = 50;

export function checkTrip(from: Coords, to: Coords) {
  const { miles } = estimateTrip(from, to);
  if (!(miles >= MIN_TRIP_MILES)) return 'Pickup and drop-off are too close together.';
  return miles > MAX_TRIP_MILES ? `Trips can be up to ${MAX_TRIP_MILES} miles.` : null;
}

export const OFFER_SECONDS = 15;
/** How long a driver can be silent before the passenger may look for someone else. */
export const DRIVER_LOST_SECONDS = 120;
