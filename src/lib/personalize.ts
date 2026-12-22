import type { DriverProfile, Me } from '@/lib/me';

export const shifts = [
  { shift: 'mornings', icon: 'mornings', title: 'Mornings', detail: '5 AM to 10 AM, commuters', from: 5, to: 10 },
  { shift: 'days', icon: 'days', title: 'Daytime', detail: '10 AM to 4 PM, errands and appointments', from: 10, to: 16 },
  { shift: 'evenings', icon: 'evenings', title: 'Evenings', detail: '4 PM to 9 PM, the trip home and dinner', from: 16, to: 21 },
  { shift: 'nights', icon: 'nights', title: 'Late nights', detail: '9 PM to 5 AM, nights out', from: 21, to: 29 },
  { shift: 'weekends', icon: 'weekends', title: 'Weekends', detail: 'Any time on Saturday or Sunday', from: 0, to: 24 },
] as const;

const isWeekend = (now: Date) => now.getDay() === 0 || now.getDay() === 6;

export function greeting(now: Date) {
  const hour = now.getHours();
  if (hour < 5 || hour >= 17) return 'Good evening';
  return hour < 12 ? 'Good morning' : 'Good afternoon';
}

/** The one trip worth suggesting right now, from what they said they ride for. Null when nothing fits. */
export function suggestTrip(uses: Me['uses'], now: Date) {
  const hour = now.getHours();
  const has = (use: Me['uses'][number]) => uses.includes(use);
  if (has('nights') && (hour >= 20 || hour < 4)) {
    return { icon: 'nights', title: 'Out tonight?', detail: 'Get a ride home', to: 'home' } as const;
  }
  if (has('commute') && !isWeekend(now)) {
    if (hour >= 5 && hour < 11) {
      return { icon: 'work', title: 'Heading to work?', detail: 'Go to your work address', to: 'work' } as const;
    }
    if (hour >= 15 && hour < 20) {
      return { icon: 'home', title: 'Done for the day?', detail: 'Go to your home address', to: 'home' } as const;
    }
  }
  if (has('errands') && hour >= 9 && hour < 18) {
    return { icon: 'errands', title: 'Errands today?', detail: 'Find your first stop', to: 'search' } as const;
  }
  if (has('airport')) {
    return { icon: 'airport', title: 'Flying soon?', detail: 'Find your airport', to: 'search' } as const;
  }
  return null;
}

/** Whether now is a time this driver planned to drive. */
export function isPlannedShift(planned: DriverProfile['shifts'], now: Date) {
  const hour = now.getHours();
  return shifts.some(
    ({ shift, from, to }) =>
      planned.includes(shift) &&
      (shift === 'weekends' ? isWeekend(now) : (hour >= from && hour < to) || hour + 24 < to),
  );
}
