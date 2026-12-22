import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0B0B0C',
    textSecondary: '#5C6068',
    background: '#FFFFFF',
    backgroundElement: '#F1F2F4',
    border: '#D9DCE1',
    danger: '#B3261E',
    accent: '#F2B21B',
    onAccent: '#0B0B0C',
    mapLand: '#E9ECEF',
    mapRoad: '#FFFFFF',
    mapPark: '#D3E6D2',
    mapWater: '#BFDDEE',
    route: '#0B0B0C',
  },
  dark: {
    text: '#FFFFFF',
    textSecondary: '#A9AEB8',
    background: '#141517',
    backgroundElement: '#26282C',
    border: '#3A3D43',
    danger: '#FF8A80',
    accent: '#F2B21B',
    onAccent: '#0B0B0C',
    mapLand: '#1E2126',
    mapRoad: '#33373E',
    mapPark: '#21352A',
    mapWater: '#1C3442',
    route: '#FFFFFF',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = {
  mono: Platform.select({ ios: 'ui-monospace', default: 'monospace' }),
};

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;
