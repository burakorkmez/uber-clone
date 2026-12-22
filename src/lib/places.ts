import * as Location from 'expo-location';

import type { Coords } from '@/convex/trip';
import type { Me } from '@/lib/me';

export type Place = NonNullable<Me['home']>;

function describe(at: Location.LocationGeocodedAddress) {
  const street = [at.streetNumber, at.street].filter(Boolean).join(' ') || at.name;
  return [street, at.city, at.region].filter(Boolean).join(', ');
}

/**
 * ponytail: the phone's own geocoder, so it needs a fairly complete address and finds few businesses.
 * Swap this one function for Google Places (step 3 in plan.md).
 */
export async function searchPlaces(text: string): Promise<Place[]> {
  const found = await Location.geocodeAsync(text);
  const places = await Promise.all(
    found.slice(0, 4).map(async ({ latitude, longitude }) => {
      const [at] = await Location.reverseGeocodeAsync({ latitude, longitude });
      return { address: (at && describe(at)) || text, latitude, longitude };
    }),
  );
  return places.filter((place, i) => places.findIndex((other) => other.address === place.address) === i);
}

/** The address at a spot, such as where the person is standing. */
export async function placeAt({ latitude, longitude }: Coords): Promise<Place> {
  const [at] = await Location.reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
  return { address: (at && describe(at)) || 'Your location', latitude, longitude };
}
