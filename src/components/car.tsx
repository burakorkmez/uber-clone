import Svg, { Circle, Rect } from 'react-native-svg';

import { Colors } from '@/constants/theme';

export const CAR = { width: 20, height: 38 };

/** A car from above, facing up. */
export function Car() {
  return (
    <Svg width={CAR.width} height={CAR.height}>
      <Rect x={0.75} y={0.75} width={18.5} height={36.5} rx={6} fill="#17181A" stroke="#FFFFFF" strokeWidth={1.5} />
      <Rect x={3.5} y={9} width={13} height={6} rx={2} fill="#8FA3B0" />
      <Rect x={4} y={28} width={12} height={4} rx={1.5} fill="#8FA3B0" />
      <Circle cx={10} cy={21.5} r={3} fill={Colors.light.accent} />
    </Svg>
  );
}
