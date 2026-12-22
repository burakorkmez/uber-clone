import { useMutation } from 'convex/react';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { HomeHeading } from '@/components/home-heading';
import { PlaceRow } from '@/components/place-row';
import { ProgressLine } from '@/components/progress-line';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { api } from '@/convex/_generated/api';
import { estimateTrip, OFFER_SECONDS, type Coords } from '@/convex/trip';
import { formatFare, formatTrip } from '@/lib/format';
import { confirm, useSecondsSince, useSubmit, type Offer, type Ride } from '@/lib/ride';

function Problem({ children }: { children: string | null }) {
  return (
    children && (
      <ThemedText type="small" color="danger" accessibilityLiveRegion="polite">
        {children}
      </ThemedText>
    )
  );
}

/** A trip to take or leave. Give it `key={offer.id}` so each one gets its own countdown. */
export function DriverOffer({ offer }: { offer: Offer }) {
  const accept = useMutation(api.rides.accept);
  const decline = useMutation(api.rides.decline);
  const accepting = useSubmit();
  const declining = useSubmit();
  // Never more than the full time, in case this phone's clock is slow.
  const [seconds] = useState(() =>
    Math.max(1, Math.min(OFFER_SECONDS, Math.round((offer.expiresAt - Date.now()) / 1000))),
  );
  const left = Math.max(0, seconds - useSecondsSince(offer.id));

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }, []);

  return (
    <>
      <View style={styles.offer}>
        <View style={styles.text}>
          <ThemedText type="title" accessibilityRole="header">
            {formatFare(offer.fareCents)}
          </ThemedText>
          <ThemedText color="textSecondary">Cash, {formatTrip(offer)} trip</ThemedText>
        </View>
        <ThemedText
          type="title"
          color="textSecondary"
          accessibilityLabel={`${left} seconds left`}
          style={{ fontVariant: ['tabular-nums'] }}>
          {left}
        </ThemedText>
      </View>
      <ProgressLine seconds={seconds} />
      <View>
        <PlaceRow icon="person" title={offer.pickup.address} detail={`Pickup, ${offer.pickupMiles.toFixed(1)} mi from you`} />
        <PlaceRow icon="place" title={offer.dropoff.address} detail="Drop-off" />
      </View>
      <Problem>{accepting.error ?? declining.error}</Problem>
      <Button
        label="Accept"
        busy={accepting.busy}
        disabled={declining.busy}
        onPress={() => accepting.submit(() => accept({ offerId: offer.id }))}
      />
      <Button
        label="Decline"
        variant="secondary"
        busy={declining.busy}
        disabled={accepting.busy}
        onPress={() => declining.submit(() => decline({ offerId: offer.id }))}
      />
    </>
  );
}

/** What a driver does next, from accepting until they have the cash. */
export function DriverRide({ ride, coords }: { ride: Ride; coords?: Coords }) {
  const advance = useMutation(api.rides.advance);
  const cancel = useMutation(api.rides.cancel);
  const dismiss = useMutation(api.rides.dismiss);
  const { busy, error, submit } = useSubmit();
  const { id: rideId, status, pickup, dropoff, riderName } = ride;
  const fare = formatFare(ride.fareCents);
  const away = (to: Coords) => (coords ? `, ${estimateTrip(coords, to).minutes} min away` : '');

  const cancelButton = (
    <Button
      label="Cancel trip"
      variant="secondary"
      disabled={busy}
      onPress={() =>
        confirm('Cancel this trip?', `We’ll find another driver for ${riderName}.`, 'Cancel trip', () =>
          submit(() => cancel({ rideId, driverId: ride.driver?.id ?? null })),
        )
      }
    />
  );

  switch (status) {
    case 'accepted':
      return (
        <>
          <HomeHeading title={`Pick up ${riderName}`} />
          <View>
            <PlaceRow icon="person" title={pickup.address} detail={`Pickup${away(pickup)}`} highlighted />
            <PlaceRow icon="place" title={dropoff.address} detail={`Drop-off, ${fare} in cash`} />
          </View>
          <Problem>{error}</Problem>
          <Button label="I’ve arrived" busy={busy} onPress={() => submit(() => advance({ rideId, to: 'arrived' }))} />
          {cancelButton}
        </>
      );
    case 'arrived':
      return (
        <>
          <HomeHeading title={`Waiting for ${riderName}`} detail="We’ve told them you’re here. Start once they’re in the car." />
          <PlaceRow icon="place" title={dropoff.address} detail={`Drop-off, ${fare} in cash`} />
          <Problem>{error}</Problem>
          <Button label="Start trip" busy={busy} onPress={() => submit(() => advance({ rideId, to: 'in_progress' }))} />
          {cancelButton}
        </>
      );
    case 'in_progress':
      return (
        <>
          <HomeHeading title={`Driving ${riderName}`} />
          <View>
            <PlaceRow icon="place" title={dropoff.address} detail={`Drop-off${away(dropoff)}`} highlighted />
            <PlaceRow icon="cash" title={fare} detail="Collect in cash when you arrive" />
          </View>
          <Problem>{error}</Problem>
          <Button
            label="Complete trip"
            busy={busy}
            onPress={() =>
              confirm(
                'Complete this trip?',
                `Only when ${riderName} is at the drop-off.`,
                'Complete',
                () => submit(() => advance({ rideId, to: 'completed' })),
                false,
              )
            }
          />
        </>
      );
    case 'completed':
      return (
        <>
          <HomeHeading title={`Collect ${fare}`} detail={`In cash from ${riderName}`} pose="driver" />
          <Problem>{error}</Problem>
          <Button label="Cash received" busy={busy} onPress={() => submit(() => dismiss({ rideId }))} />
        </>
      );
    default:
      return (
        <>
          <HomeHeading title={`${riderName} cancelled`} detail="You’re back online and can get new trips." pose="driver" />
          <Problem>{error}</Problem>
          <Button label="OK" busy={busy} onPress={() => submit(() => dismiss({ rideId }))} />
        </>
      );
  }
}

const styles = StyleSheet.create({
  offer: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  text: { flex: 1 },
});
