import { useMutation } from 'convex/react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { HomeHeading } from '@/components/home-heading';
import { PlaceRow } from '@/components/place-row';
import { ProgressLine } from '@/components/progress-line';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { api } from '@/convex/_generated/api';
import { DRIVER_LOST_SECONDS, estimateTrip, type Coords } from '@/convex/trip';
import { useTheme } from '@/hooks/use-theme';
import { formatFare, formatTrip } from '@/lib/format';
import { confirm, useClockOffset, useSecondsSince, useSubmit, type Ride } from '@/lib/ride';

const RECONNECTING_SECONDS = 20;

/** What a passenger sees from the request until they've paid. */
export function PassengerRide({ ride, car }: { ride: Ride; car?: Coords & { updatedAt: number } }) {
  const request = useMutation(api.rides.request);
  const cancel = useMutation(api.rides.cancel);
  const dismiss = useMutation(api.rides.dismiss);
  const findAnother = useMutation(api.rides.findAnotherDriver);
  const { busy, error, submit } = useSubmit();
  const offset = useClockOffset();
  const silent = useSecondsSince(car?.updatedAt, car && offset !== undefined ? car.updatedAt - offset : undefined);

  const { id: rideId, status, pickup, dropoff, fareCents } = ride;
  const driver = ride.driver?.firstName ?? 'Your driver';
  const driverId = ride.driver?.id ?? null;
  const minutes = car && estimateTrip(car, status === 'in_progress' ? dropoff : pickup).minutes;

  const problem = error && (
    <ThemedText type="small" color="danger" accessibilityLiveRegion="polite">
      {error}
    </ThemedText>
  );
  const cancelButton = (
    <Button
      label="Cancel ride"
      variant="secondary"
      busy={busy}
      onPress={() =>
        confirm(
          'Cancel this ride?',
          ride.driver ? `${driver} is already on the way. Cancelling is free.` : 'Cancelling is free.',
          'Cancel ride',
          () => submit(() => cancel({ rideId, driverId })),
        )
      }
    />
  );

  if (status === 'searching') {
    return (
      <>
        <HomeHeading
          title="Finding your driver"
          detail={
            ride.lostDriver
              ? 'Your driver couldn’t make it, so we’re asking others nearby.'
              : 'We’re asking the closest drivers. This can take a few minutes.'
          }
          pose="phone"
        />
        <ProgressLine />
        <PlaceRow icon="place" title={dropoff.address} detail={`${formatFare(fareCents)} in cash`} />
        {problem}
        {cancelButton}
      </>
    );
  }

  if (status === 'no_drivers') {
    return (
      <>
        <HomeHeading title="No drivers nearby" detail="Everyone’s busy right now. Try again in a few minutes." pose="pin" />
        {problem}
        <Button label="Try again" busy={busy} onPress={() => submit(() => request({ pickup, dropoff, fareCents }))} />
        <Button label="Not now" variant="secondary" disabled={busy} onPress={() => submit(() => dismiss({ rideId }))} />
      </>
    );
  }

  if (status === 'completed') {
    return (
      <>
        <HomeHeading title="You’ve arrived" detail={dropoff.address} pose="passenger" />
        <PlaceRow icon="cash" title={`Pay ${driver} ${formatFare(fareCents)} in cash`} detail={formatTrip(ride)} />
        {problem}
        <Button label="Done" busy={busy} onPress={() => submit(() => dismiss({ rideId }))} />
      </>
    );
  }

  const lost = silent >= DRIVER_LOST_SECONDS;
  const started = status === 'in_progress';
  const heading = {
    accepted: {
      title: minutes === undefined ? `${driver} is on the way` : `${driver} is ${minutes} min away`,
      detail: `Meet at ${pickup.address}`,
    },
    arrived: { title: `${driver} is here`, detail: `Meet at ${pickup.address}` },
    in_progress: {
      title: minutes === undefined ? 'On your way' : `About ${minutes} min to go`,
      detail: `Heading to ${dropoff.address}`,
    },
    cancelled: { title: 'Ride cancelled', detail: undefined },
  }[status];

  return (
    <>
      <HomeHeading {...heading} />
      {ride.driver && <CarCard vehicle={ride.driver.vehicle} />}
      {silent >= RECONNECTING_SECONDS && (
        <PlaceRow
          icon="weakSignal"
          title={`Reconnecting to ${driver}`}
          detail={lost ? 'We haven’t heard from their phone for a while' : 'The map shows where they were last'}
        />
      )}
      {started && <PlaceRow icon="cash" title={formatFare(fareCents)} detail="Pay in cash when you arrive" />}
      {problem}
      {lost && !started && (
        <Button label="Find another driver" busy={busy} onPress={() => submit(() => findAnother({ rideId, driverId }))} />
      )}
      {lost && started && (
        <Button
          label="End this ride"
          variant="secondary"
          busy={busy}
          onPress={() =>
            confirm('End this ride?', `We can’t reach ${driver}’s phone. Only end it if your trip is over.`, 'End ride', () =>
              submit(() => cancel({ rideId, driverId, endTrip: true })),
            )
          }
        />
      )}
      {!started && cancelButton}
    </>
  );
}

/** What to look for at the curb. The plate is the biggest thing on it. */
function CarCard({ vehicle }: { vehicle: NonNullable<Ride['driver']>['vehicle'] }) {
  const theme = useTheme();
  return (
    <View accessible style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.car}>
        <ThemedText type="button">
          {vehicle.make} {vehicle.model}
        </ThemedText>
        <ThemedText type="small" color="textSecondary">
          {vehicle.color}
        </ThemedText>
      </View>
      <ThemedText type="title" style={styles.plate}>
        {vehicle.plate}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  car: { flexGrow: 1 },
  plate: { letterSpacing: 0.5 },
});
