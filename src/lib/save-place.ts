import { useMutation } from 'convex/react';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';

import { api } from '@/convex/_generated/api';
import { errorMessage } from '@/lib/error-message';
import type { Place } from '@/lib/places';

export function useSavePlace() {
  const mutate = useMutation(api.users.savePlace);
  const [error, setError] = useState<string | null>(null);

  async function save(kind: 'home' | 'work', place: Place) {
    setError(null);
    try {
      await mutate({ kind, place });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(errorMessage(e));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }

  return { save, error };
}
