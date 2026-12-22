import { Image, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const poses = {
  wave: require('@/assets/images/mascot/miles-wave.webp'),
  phone: require('@/assets/images/mascot/miles-phone.webp'),
  mail: require('@/assets/images/mascot/miles-mail.webp'),
  passenger: require('@/assets/images/mascot/miles-passenger.webp'),
  driver: require('@/assets/images/mascot/miles-driver.webp'),
  pin: require('@/assets/images/mascot/miles-pin.webp'),
  clipboard: require('@/assets/images/mascot/miles-clipboard.webp'),
};
export type MilesPose = keyof typeof poses;

// Same framing as the still wave, so one can stand in for the other.
const waveLoop = require('@/assets/images/mascot/miles-wave-loop.webp');

/** Miles, the app mascot. Decorative, so screen readers skip him. */
export function Miles({
  pose,
  animated,
  style,
  align = 'bottom',
}: {
  pose: MilesPose;
  /** Plays the waving loop, unless the person has reduced motion turned on. Only for the wave pose. */
  animated?: boolean;
  style?: StyleProp<ImageStyle>;
  align?: 'top' | 'bottom';
}) {
  const reducedMotion = useReducedMotion();
  const plays = animated && pose === 'wave' && !reducedMotion;

  return (
    <Image
      source={plays ? waveLoop : poses[pose]}
      placeholder={plays ? poses.wave : undefined}
      placeholderContentFit="contain"
      contentFit="contain"
      contentPosition={align}
      accessible={false}
      style={style}
    />
  );
}
