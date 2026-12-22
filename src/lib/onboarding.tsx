import { useAuth } from '@clerk/expo';
import { useMutation } from 'convex/react';
import * as Haptics from 'expo-haptics';
import { router, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { createContext, use, useState, type ReactNode } from 'react';

import { api } from '@/convex/_generated/api';
import { errorMessage } from '@/lib/error-message';
import { setFirstVisit, type DriverProfile, type Me } from '@/lib/me';
import type { Place } from '@/lib/places';

const blank = {
  role: undefined as Me['role'] | undefined,
  // Undefined until they type, so a name they cleared stays cleared.
  firstName: undefined as string | undefined,
  lastName: undefined as string | undefined,
  phone: '',
  uses: [] as Me['uses'],
  home: undefined as Place | undefined,
  work: undefined as Place | undefined,
  make: '',
  model: '',
  year: '',
  color: '',
  plate: '',
  licenseNumber: '',
  confirmed: [] as string[],
  shifts: [] as DriverProfile['shifts'],
};
export type Draft = typeof blank;

const steps = {
  // Location comes before places, because Android only looks up addresses once location is allowed.
  rider: ['role', 'name', 'phone', 'uses', 'location', 'places'],
  driver: ['role', 'name', 'phone', 'car', 'license', 'shifts', 'location'],
} as const;
export type Step = (typeof steps)[Me['role']][number];
export const stepsFor = (role: Me['role'] = 'rider'): readonly Step[] => steps[role];

export const REQUIREMENTS = [
  'I’m 21 or older',
  'My license is valid, and I’ve driven for at least a year',
  'My car is insured',
];

const OnboardingContext = createContext<{ draft: Draft; update: (changes: Partial<Draft>) => void } | null>(null);

/** Keeps the answers on the phone, so leaving to look up a plate number doesn't lose them. */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const key = `onboarding-${userId}`;
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      return { ...blank, ...JSON.parse(SecureStore.getItem(key) ?? '{}') };
    } catch {
      return blank;
    }
  });

  const update = (changes: Partial<Draft>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    SecureStore.setItemAsync(key, JSON.stringify(next)).catch(() => {}); // only a convenience
  };

  return <OnboardingContext value={{ draft, update }}>{children}</OnboardingContext>;
}

export function useOnboarding(step: Step) {
  const context = use(OnboardingContext);
  if (!context) throw new Error('useOnboarding needs OnboardingProvider.');
  const { draft, update } = context;
  const { userId } = useAuth();
  const save = useMutation(api.users.completeOnboarding);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Opens the next step, or finishes on the last one. The root layout then switches to the home screen. */
  async function next() {
    const all = stepsFor(draft.role);
    const following = all[all.indexOf(step) + 1];
    if (following) {
      router.push(`/onboarding/${following}` as Href);
      return;
    }
    setBusy(true);
    setError(null);
    setFirstVisit(true); // before saving, because the home screen can open before the save returns
    try {
      const { firstName = '', lastName = '', phone } = draft;
      await save({
        firstName,
        lastName,
        phone,
        details:
          draft.role === 'driver'
            ? {
                role: 'driver',
                vehicle: {
                  make: draft.make,
                  model: draft.model,
                  year: Number(draft.year),
                  color: draft.color,
                  plate: draft.plate,
                },
                licenseNumber: draft.licenseNumber,
                shifts: draft.shifts,
                confirmed: REQUIREMENTS.every((item) => draft.confirmed.includes(item)),
              }
            : { role: 'rider', uses: draft.uses, home: draft.home, work: draft.work },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      SecureStore.deleteItemAsync(`onboarding-${userId}`).catch(() => {});
    } catch (e) {
      setFirstVisit(false);
      setError(errorMessage(e));
      setBusy(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }

  return { draft, update, next, busy, error };
}

/** Adds the item, or removes it if it's already there. */
export const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];
