import { useConvexConnectionState } from 'convex/react';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LiveCar, type CarPosition } from '@/components/live-car';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { milesBetween, type Coords } from '@/convex/trip';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useMe } from '@/lib/me';

// ponytail: placeholder until the launch city is chosen (section 5 in plan.md)
const CITY = { latitude: 37.7793, longitude: -122.4193 };
const CLOSE = { latitudeDelta: 0.02, longitudeDelta: 0.02 };

/** A region with room around both points. */
function regionAround(a: Coords, b: Coords) {
  const span = (x: number, y: number) => Math.max(0.006, Math.abs(x - y) * 1.7);
  return {
    latitude: (a.latitude + b.latitude) / 2,
    longitude: (a.longitude + b.longitude) / 2,
    latitudeDelta: span(a.latitude, b.latitude),
    longitudeDelta: span(a.longitude, b.longitude),
  };
}

/** Changes when the map should move by itself: often enough to keep up, rarely enough to look around in peace. */
function viewKey(from?: Coords, to?: Coords) {
  if (from && to) return `trip ${to.latitude},${to.longitude} ${Math.round(Math.log2(milesBetween(from, to) + 0.05))}`;
  const one = from ?? to;
  return one && `${one.latitude.toFixed(2)},${one.longitude.toFixed(2)}`;
}

type Props = {
  /** The person holding the phone. */
  coords?: Coords;
  pickup?: Coords;
  dropoff?: Coords;
  car?: CarPosition;
  /** The leg in progress. The map frames it and draws a line along it. Without one, it stays on the person. */
  leg?: { from?: Coords; to?: Coords };
  children: ReactNode;
};

/** The map with a panel over its lower edge. Shared by passengers and drivers. */
export function HomeLayout({ coords, pickup, dropoff, car, leg, children }: Props) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const me = useMe();
  const { isWebSocketConnected } = useConvexConnectionState();
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [mapHeight, setMapHeight] = useState(0);

  const from = leg ? leg.from : coords;
  const to = leg?.to;
  const moveMap = useEffectEvent(() => {
    const one = from ?? to;
    if (one) map.current?.animateToRegion(from && to ? regionAround(from, to) : { ...one, ...CLOSE }, 400);
  });
  const view = viewKey(from, to);
  useEffect(() => {
    if (ready && view) moveMap();
  }, [ready, view, mapHeight]);

  return (
    <View style={[styles.fill, { backgroundColor: theme.background }]}>
      <View style={styles.map} onLayout={(e) => setMapHeight(Math.round(e.nativeEvent.layout.height))}>
        <MapView
          ref={map}
          style={StyleSheet.absoluteFill}
          initialRegion={{ ...(coords ?? me.home ?? CITY), ...CLOSE }}
          onMapReady={() => setReady(true)}
          showsUserLocation={!!coords}
          showsMyLocationButton={false}
          toolbarEnabled={false}
          rotateEnabled={false} // the car's direction is drawn for a map with north up
          pitchEnabled={false}
          userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}>
          {from && to && (
            // ponytail: a straight line, not the road. Needs Google Routes (step 3 in plan.md).
            <Polyline coordinates={[from, to]} strokeColor={theme.text} strokeWidth={3} lineDashPattern={[2, 8]} />
          )}
          {pickup && <Stop at={pickup} label="Pickup" />}
          {dropoff && <Stop at={dropoff} label="Drop-off" square />}
          {car && <LiveCar position={car} />}
        </MapView>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Your account"
        onPress={() => {
          Haptics.selectionAsync();
          router.push('/account');
        }}
        style={[styles.avatar, { top: insets.top + Spacing.two, backgroundColor: theme.background }]}>
        <ThemedText type="button" maxFontSizeMultiplier={1.2}>
          {me.firstName[0].toUpperCase()}
        </ThemedText>
      </Pressable>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden={isWebSocketConnected}
        importantForAccessibility={isWebSocketConnected ? 'no-hide-descendants' : 'auto'}
        style={[
          styles.offline,
          { top: insets.top + Spacing.two, backgroundColor: theme.text },
          // Short drops, such as coming back to the app, aren't worth mentioning.
          isWebSocketConnected ? styles.hidden : styles.shown,
        ]}>
        <ThemedText type="small" color="background" maxFontSizeMultiplier={1.4}>
          No connection. Trying again…
        </ThemedText>
      </Animated.View>
      <View style={[styles.panel, { backgroundColor: theme.background, maxHeight: height * 0.68 }]}>
        <ScrollView
          alwaysBounceVertical={false}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

function Stop({ at, label, square }: { at: Coords; label: string; square?: boolean }) {
  const theme = useTheme();
  const { latitude, longitude } = at;
  return (
    <Marker coordinate={{ latitude, longitude }} anchor={{ x: 0.5, y: 0.5 }} zIndex={2} accessibilityLabel={label}>
      <View style={[styles.stop, { backgroundColor: theme.text, borderRadius: square ? 4 : 11 }]}>
        <View style={{ width: 8, height: 8, borderRadius: square ? 1 : 4, backgroundColor: theme.background }} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  map: { flex: 1, marginBottom: -24 },
  stop: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  avatar: {
    position: 'absolute',
    right: Spacing.three,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 10px rgba(0, 0, 0, 0.18)',
  },
  offline: {
    position: 'absolute',
    left: Spacing.three,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 24,
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
  },
  hidden: { opacity: 0, transitionDelay: '0ms' },
  shown: { opacity: 1, transitionDelay: '2000ms' },
  panel: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  content: { paddingTop: Spacing.four, paddingHorizontal: Spacing.three + Spacing.one, gap: Spacing.three },
});
