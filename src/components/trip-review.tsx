import { useMutation } from 'convex/react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { HomeHeading } from '@/components/home-heading';
import { PlaceRow } from '@/components/place-row';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { api } from '@/convex/_generated/api';
import { checkTrip, estimateTrip } from '@/convex/trip';
import { formatFare, formatTrip } from '@/lib/format';
import type { Place } from '@/lib/places';
import { useSubmit } from '@/lib/ride';

type Props = {
  pickup?: Place;
  dropoff: Place;
  /** Still working out where they are. */
  locating: boolean;
  onChange: (stop: 'pickup' | 'search') => void;
  onClose: () => void;
};

/** The last look before requesting: where from, where to, and what it costs. */
export function TripReview({ pickup, dropoff, locating, onChange, onClose }: Props) {
  const request = useMutation(api.rides.request);
  const { busy, error, submit } = useSubmit();
  const trip = pickup && estimateTrip(pickup, dropoff);
  const problem = pickup ? checkTrip(pickup, dropoff) : null;

  return (
    <>
      <HomeHeading title="Your trip" />
      <View>
        <PlaceRow
          icon="person"
          title={pickup?.address ?? (locating ? 'Finding where you are…' : 'Add a pickup address')}
          detail="Pickup"
          highlighted={!pickup && !locating}
          onPress={() => onChange('pickup')}
        />
        <PlaceRow icon="place" title={dropoff.address} detail="Drop-off" onPress={() => onChange('search')} />
      </View>
      {trip && !problem && (
        <View accessible style={styles.price}>
          <View style={styles.text}>
            <ThemedText type="button">About {formatTrip(trip)}</ThemedText>
            <ThemedText type="small" color="textSecondary">
              Fixed price, paid to your driver in cash
            </ThemedText>
          </View>
          <ThemedText type="title" style={styles.fare}>
            {formatFare(trip.fareCents)}
          </ThemedText>
        </View>
      )}
      {(problem ?? error) && (
        <ThemedText type="small" color="danger" accessibilityLiveRegion="polite">
          {problem ?? error}
        </ThemedText>
      )}
      <Button
        label="Request ride"
        busy={busy}
        disabled={!trip || !!problem}
        onPress={() => {
          if (pickup && trip) submit(() => request({ pickup, dropoff, fareCents: trip.fareCents }));
        }}
      />
      <Button label="Not now" variant="secondary" disabled={busy} onPress={onClose} />
    </>
  );
}

const styles = StyleSheet.create({
  price: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1 },
  fare: { fontVariant: ['tabular-nums'] },
});
