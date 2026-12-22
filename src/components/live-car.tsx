import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Marker } from 'react-native-maps';
import { useReducedMotion } from 'react-native-reanimated';

import { Car } from '@/components/car';
import { milesBetween, type Coords } from '@/convex/trip';

export type CarPosition = Coords & { heading: number };

const GLIDE_MS = 4000; // the time between two updates, so the car never stops and starts

/**
 * Moves smoothly from one update to the next.
 * ponytail: one small render per frame, since the map only takes positions from React.
 */
function useGlide(target: CarPosition) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(target);
  const at = useRef(target);
  const { latitude, longitude, heading } = target;

  useEffect(() => {
    const from = at.current;
    // After a gap, jump there instead of flying across the city.
    const jump = reduced || milesBetween(from, { latitude, longitude }) > 0.5;
    const turn = ((((heading - from.heading) % 360) + 540) % 360) - 180; // the short way round
    let start: number | undefined;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const t = jump ? 1 : Math.min(1, (now - start) / GLIDE_MS);
      at.current = {
        latitude: from.latitude + (latitude - from.latitude) * t,
        longitude: from.longitude + (longitude - from.longitude) * t,
        heading: from.heading + turn * Math.min(1, t * 6), // cars turn faster than they travel
      };
      setShown(at.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [latitude, longitude, heading, reduced]);

  return shown;
}

/** The driver's car on the passenger's map. */
export function LiveCar({ position }: { position: CarPosition }) {
  const { heading, ...coordinate } = useGlide(position);
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} zIndex={3} accessibilityLabel="Your driver">
      {/* Square, so the car isn't clipped while it turns. */}
      <View style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ transform: [{ rotate: `${heading}deg` }] }}>
          <Car />
        </View>
      </View>
    </Marker>
  );
}
