import { useMutation } from 'convex/react';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { api } from '@/convex/_generated/api';
import type { Coords } from '@/convex/trip';

export type Position = Coords & { heading: number | null };
type State = { status: 'loading' | 'on' | 'off'; coords?: Position };

const toState = ({ coords: { latitude, longitude, heading } }: Location.LocationObject): State => ({
  status: 'on',
  coords: { latitude, longitude, heading },
});

/** Follows the phone's GPS while the screen is open. `status` is "off" when location isn't allowed or available. */
export function useCoords() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stopped = false;
    let watch: Location.LocationSubscription | undefined;
    const update = (next: State) => {
      if (!stopped) setState(next);
    };

    async function start() {
      try {
        const { granted } = await Location.getForegroundPermissionsAsync();
        if (!granted) return update({ status: 'off' });
        // Something to show straight away, while the GPS warms up.
        const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
        if (last) update(toState(last));
        watch = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 2000 },
          (position) => update(toState(position)),
          () => update({ status: 'off' }),
        );
        if (stopped) watch.remove();
      } catch {
        update({ status: 'off' });
      }
    }

    start();
    return () => {
      stopped = true;
      watch?.remove();
    };
  }, [attempt]);

  useEffect(() => {
    // They may have just changed it in Settings.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') setAttempt((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);

  /** Asks again if the phone still allows it, otherwise opens Settings. */
  async function turnOn() {
    const { granted, canAskAgain } = await Location.getForegroundPermissionsAsync();
    if (granted || !canAskAgain) await Linking.openSettings();
    else await Location.requestForegroundPermissionsAsync();
    setAttempt((n) => n + 1);
  }

  return { ...state, turnOn };
}

/**
 * Sends the driver's position every `everyMs`, even when parked, so the server can tell a parked
 * driver from one who lost connection.
 */
export function useShareLocation(coords: Position | undefined, enabled: boolean, everyMs: number) {
  const share = useMutation(api.drivers.shareLocation);
  const latest = useRef(coords);
  useEffect(() => {
    latest.current = coords;
  }, [coords]);

  const ready = enabled && !!coords;
  useEffect(() => {
    if (!ready) return;
    let sending = false;
    async function send() {
      // Convex holds unsent calls until it reconnects. One waiting is enough, more would be old news.
      if (sending || !latest.current) return;
      sending = true;
      try {
        await share(latest.current);
      } catch {
        // The next one is seconds away.
      }
      sending = false;
    }
    send();
    const timer = setInterval(send, everyMs);
    return () => clearInterval(timer);
  }, [ready, everyMs, share]);
}
