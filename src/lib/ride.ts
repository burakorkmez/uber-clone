import type { FunctionReturnType } from 'convex/server';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import type { api } from '@/convex/_generated/api';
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

/** Seconds on screen since `value` last changed. Counts by itself, so a wrong phone clock doesn't matter. */
export function useSecondsSince(value: unknown) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    let count = 0;
    const timer = setInterval(() => setSeconds(++count), 1000);
    return () => clearInterval(timer);
  }, [value]);
  return seconds;
}

export function confirm(title: string, message: string, action: string, onConfirm: () => void, destructive = true) {
  Alert.alert(title, message, [
    { text: destructive ? 'Keep it' : 'Not yet', style: 'cancel' },
    { text: action, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
