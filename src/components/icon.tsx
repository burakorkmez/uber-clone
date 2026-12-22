import { SymbolView } from 'expo-symbols';

import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const icons = {
  search: { ios: 'magnifyingglass', android: 'search' },
  home: { ios: 'house.fill', android: 'home' },
  work: { ios: 'briefcase.fill', android: 'work' },
  nights: { ios: 'moon.stars.fill', android: 'nightlife' },
  airport: { ios: 'airplane', android: 'flight' },
  errands: { ios: 'bag.fill', android: 'shopping_bag' },
  mornings: { ios: 'sunrise.fill', android: 'wb_twilight' },
  days: { ios: 'sun.max.fill', android: 'sunny' },
  evenings: { ios: 'sunset.fill', android: 'routine' },
  weekends: { ios: 'calendar', android: 'calendar_month' },
  place: { ios: 'mappin', android: 'location_on' },
  locationOff: { ios: 'location.slash.fill', android: 'location_off' },
  person: { ios: 'person.fill', android: 'person' },
  phone: { ios: 'phone.fill', android: 'call' },
  car: { ios: 'car.fill', android: 'directions_car' },
  license: { ios: 'person.text.rectangle.fill', android: 'badge' },
  cash: { ios: 'banknote.fill', android: 'payments' },
  weakSignal: { ios: 'wifi.exclamationmark', android: 'signal_wifi_bad' },
  clock: { ios: 'clock.fill', android: 'schedule' },
  check: { ios: 'checkmark', android: 'check' },
  close: { ios: 'xmark', android: 'close' },
} as const;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 22, color = 'text' }: { name: IconName; size?: number; color?: ThemeColor }) {
  const theme = useTheme();
  const { ios, android } = icons[name];
  return <SymbolView name={{ ios, android, web: android }} size={size} tintColor={theme[color]} accessible={false} />;
}
