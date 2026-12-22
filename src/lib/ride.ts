import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';

import { api } from '@/convex/_generated/api';
import { errorMessage } from '@/lib/error-message';

export type Ride = NonNullable<FunctionReturnType<typeof api.rides.current>>;
export type Offer = NonNullable<FunctionReturnType<typeof api.rides.offer>>;

/** Runs one action at a time, with its loading state, error and haptics. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(errorMessage(e));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    setBusy(false);
  }

  return { busy, error, submit };
}

/** Vibrates when the other person changes the ride. `undefined` means still loading, so opening the app stays quiet. */
export function useStatusHaptics(
  status: string | null | undefined,
  feel: Record<string, Haptics.NotificationFeedbackType>,
) {
  const previous = useRef(status);
  useEffect(() => {
    if (previous.current !== undefined && previous.current !== status && status && feel[status]) {
      Haptics.notificationAsync(feel[status]);
    }
    previous.current = status;
  }, [status, feel]);
}

/**
 * Seconds since `value` last changed. Starts at 0, or at its real age if you know when it happened:
 * pass that as `since`, in this phone's time.
 */
export function useSecondsSince(value: unknown, since?: number) {
  const [seconds, setSeconds] = useState(0);
  const [counting, setCounting] = useState(value);
  if (value !== counting) {
    setCounting(value);
    setSeconds(0); // now, not at the next tick
  }
  useEffect(() => {
    let count = since === undefined ? 0 : Math.max(0, Math.floor((Date.now() - since) / 1000));
    const timer = setInterval(() => setSeconds(++count), 1000);
    return () => clearInterval(timer);
  }, [value, since]);
  return seconds;
}

/** Milliseconds this phone's clock is behind the server's. Undefined until we know. */
export function useClockOffset() {
  const serverTime = useMutation(api.rides.serverTime);
  const [offset, setOffset] = useState<number>();
  useEffect(() => {
    let stopped = false;
    const measure = () =>
      serverTime().then(
        (now) => !stopped && setOffset(now - Date.now()),
        () => {}, // counting from 0 still works
      );
    measure();
    // Timers pause in the background, and the clock may have been changed in Settings.
    const subscription = AppState.addEventListener('change', (next) => next === 'active' && measure());
    return () => {
      stopped = true;
      subscription.remove();
    };
  }, [serverTime]);
  return offset;
}

export function confirm(title: string, message: string, action: string, onConfirm: () => void, destructive = true) {
  Alert.alert(title, message, [
    { text: destructive ? 'Keep it' : 'Not yet', style: 'cancel' },
    { text: action, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
