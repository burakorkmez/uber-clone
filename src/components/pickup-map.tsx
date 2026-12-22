import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Ellipse, G, Line, Path, Polygon } from 'react-native-svg';

import { Car, CAR } from '@/components/car';
import { useTheme } from '@/hooks/use-theme';

// Drawn 1:1 in points and anchored to the bottom, so the pickup spot never drifts from Miles' feet.
// ponytail: wide enough for phones; draw a wider canvas if tablets become a target.
const W = 520;
const H = 720;
/** Pickup spot, measured from the bottom centre of the map. */
export const PICKUP = { x: 32, y: 58 };

const TILT = 0.12;
type Point = [number, number];
/** Street-grid coordinates (pickup is 0,0) to canvas points. */
const at = (x: number, y: number): Point => [
  W / 2 + PICKUP.x + x * Math.cos(TILT) - y * Math.sin(TILT),
  H - PICKUP.y + x * Math.sin(TILT) + y * Math.cos(TILT),
];
const poly = (...points: Point[]) => points.map((p) => p.join(',')).join(' ');

const STREETS_X = [-262, -160, 62, 158, 250];
const STREETS_Y = [-640, -520, -400, -286, -172, 0, 104];

const ROUTE = [at(300, -400), at(-160, -400), at(-160, 0), at(0, 0)];
// Distance along the route, and the matching x, y and heading, worked out once for the animation to interpolate.
const TRAVELLED = [0];
const HEADINGS: number[] = [];
for (let i = 1; i < ROUTE.length; i++) {
  const dx = ROUTE[i][0] - ROUTE[i - 1][0];
  const dy = ROUTE[i][1] - ROUTE[i - 1][1];
  TRAVELLED.push(TRAVELLED[i - 1] + Math.hypot(dx, dy));
  let heading = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const last = HEADINGS.at(-1);
  if (last !== undefined) heading = last + ((((heading - last + 180) % 360) + 360) % 360) - 180; // turn the short way
  HEADINGS.push(heading);
}
const LENGTH = TRAVELLED[TRAVELLED.length - 1];
const STOP = LENGTH - 98; // the car parks beside Miles, not under him
const XS = ROUTE.map((p) => p[0]);
const YS = ROUTE.map((p) => p[1]);
// Steer through each corner over the 16pt either side of it.
const TURN_AT = TRAVELLED.slice(1, -1).flatMap((d) => [d - 16, d + 16]);
const TURN_TO = HEADINGS.slice(1).flatMap((h, i) => [HEADINGS[i], h]);

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function PickupMap() {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const driven = useSharedValue(reduced ? STOP : 0);

  useEffect(() => {
    if (reduced) return;
    driven.set(withDelay(350, withTiming(STOP, { duration: 3200, easing: Easing.bezier(0.45, 0, 0.2, 1) })));
  }, [driven, reduced]);

  // The car eats the route as it drives, so only the road still ahead is drawn.
  const routeProps = useAnimatedProps(() => ({ strokeDashoffset: -driven.get() }));

  const carStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(driven.get(), TRAVELLED, XS) - CAR.width / 2 },
      { translateY: interpolate(driven.get(), TRAVELLED, YS) - CAR.height / 2 },
      { rotate: `${interpolate(driven.get(), TURN_AT, TURN_TO, Extrapolation.CLAMP)}deg` },
    ],
  }));

  const [pickupX, pickupY] = at(0, 0);

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.mapLand, overflow: 'hidden' }]}>
      <View style={styles.canvas}>
        <Svg width={W} height={H}>
          <Polygon
            points={poly(at(62, -400), at(250, -400), at(250, -172), at(62, -172))}
            fill={theme.mapPark}
          />
          <Path
            d={`M${at(-420, -330)} C${at(-300, -300)} ${at(-250, -190)} ${at(-262, -60)} S${at(-240, 90)} ${at(-200, 200)}`}
            stroke={theme.mapWater}
            strokeWidth={58}
            fill="none"
          />
          <G stroke={theme.mapRoad} strokeLinecap="round">
            {STREETS_X.map((x) => {
              const [x1, y1] = at(x, -800);
              const [x2, y2] = at(x, 200);
              return <Line key={x} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={x === -160 ? 18 : 10} />;
            })}
            {STREETS_Y.map((y) => {
              const [x1, y1] = at(-500, y);
              const [x2, y2] = at(500, y);
              return (
                <Line key={y} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={y === -400 || y === 0 ? 18 : 10} />
              );
            })}
          </G>
          <AnimatedPath
            animatedProps={routeProps}
            d={`M${ROUTE.map((p) => p.join(' ')).join(' L')}`}
            stroke={theme.route}
            strokeWidth={5}
            strokeLinejoin="round"
            strokeDasharray={[LENGTH, LENGTH]}
            fill="none"
          />
          <Ellipse cx={pickupX} cy={pickupY} rx={78} ry={20} fill={theme.accent} />
          <Ellipse cx={pickupX} cy={pickupY} rx={62} ry={14} fill="#000" opacity={0.22} />
        </Svg>
        <Animated.View style={[styles.car, carStyle]}>
          <Car />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { position: 'absolute', bottom: 0, left: '50%', marginLeft: -W / 2, width: W, height: H },
  car: { position: 'absolute', left: 0, top: 0, width: CAR.width, height: CAR.height },
});
