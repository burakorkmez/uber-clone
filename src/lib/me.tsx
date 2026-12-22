import type { FunctionReturnType } from 'convex/server';
import { createContext, use } from 'react';

import type { api } from '@/convex/_generated/api';

export type Me = NonNullable<FunctionReturnType<typeof api.users.me>>;
export type DriverProfile = NonNullable<Me['driver']>;

const MeContext = createContext<Me | null>(null);
export const MeProvider = MeContext.Provider;

/** The signed-in person. Only for screens inside (app), which open once onboarding is done. */
export function useMe() {
  const me = use(MeContext);
  if (!me) throw new Error('useMe is only available after onboarding.');
  return me;
}

// True from finishing onboarding until the app is closed, so the first visit gets a proper welcome.
let firstVisit = false;
export const isFirstVisit = () => firstVisit;
export const setFirstVisit = (value: boolean) => {
  firstVisit = value;
};
