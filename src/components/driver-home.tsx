import { useMutation, useQuery } from 'convex/react';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/button';
import { DriverOffer, DriverRide } from '@/components/driver-trip';
import { HomeHeading } from '@/components/home-heading';
import { HomeLayout } from '@/components/home-layout';
import { PlaceRow } from '@/components/place-row';
import { ThemedText } from '@/components/themed-text';
import { api } from '@/convex/_generated/api';
import { useTheme } from '@/hooks/use-theme';
import { useCoords, useShareLocation } from '@/lib/location';
import { isFirstVisit, useMe, type DriverProfile } from '@/lib/me';
import { greeting, isPlannedShift, shifts } from '@/lib/personalize';
import { useStatusHaptics, useSubmit } from '@/lib/ride';

const feel = { cancelled: Haptics.NotificationFeedbackType.Warning };

/** A sleeping phone stops sending its location, and drivers would stop getting trips. */
function KeepAwake() {
  useKeepAwake();
  return null;
}

export function DriverHome({ driver }: { driver: DriverProfile }) {
  const theme = useTheme();
  const me = useMe();
  const { coords, status: location, turnOn } = useCoords();
  const setOnline = useMutation(api.drivers.setOnline);
  const { busy, error, submit } = useSubmit();

  const current = useQuery(api.rides.current);
  const offer = useQuery(api.rides.offer);
  // A new trip matters more than the notice that the last one was cancelled.
  const ride = offer && current?.status === 'cancelled' ? null : current;
  const moving = ride?.status === 'accepted' || ride?.status === 'arrived' || ride?.status === 'in_progress';
  const approved = driver.status === 'approved';
  const sharing = moving || (driver.isOnline && approved);
  useShareLocation(coords, sharing, moving ? 4000 : 15_000);
  useStatusHaptics(current && current.status, feel);

  // The approval arrives while they're looking at this screen, so let them feel it.
  const previous = useRef(driver.status);
  useEffect(() => {
    if (previous.current === 'pending' && driver.status === 'approved') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    previous.current = driver.status;
  }, [driver.status]);

  const { color, make, model, plate } = driver.vehicle;
  const car = `${color} ${make} ${model}, ${plate}`;
  const now = new Date();
  const planned = shifts.filter(({ shift }) => driver.shifts.includes(shift)).map(({ title }) => title);
  const pending = driver.status === 'pending';

  const problem = error && (
    <ThemedText type="small" color="danger" accessibilityLiveRegion="polite">
      {error}
    </ThemedText>
  );
  const onlineButton = (
    <Button
      label={driver.isOnline ? 'Go offline' : 'Go online'}
      variant={driver.isOnline ? 'secondary' : 'primary'}
      busy={busy}
      disabled={ride === undefined || (!driver.isOnline && location === 'loading')}
      onPress={() => submit(() => setOnline({ online: !driver.isOnline }))}
    />
  );

  const idle =
    !approved ? (
      <>
        <HomeHeading
          title={pending ? `${isFirstVisit() ? 'Welcome' : 'Hang tight'}, ${me.firstName}` : 'We couldn’t approve you'}
          detail={
            pending
              ? 'We’re checking your details. This screen changes by itself when you can drive.'
              : 'Something in your details didn’t pass our check, so you can’t drive with this account.'
          }
          pose="clipboard"
        />
        {problem}
        {driver.isOnline && onlineButton}
        <View>
          <PlaceRow icon="check" title="Your profile" detail="Done" />
          <PlaceRow icon="car" title={car} detail={pending ? 'In review' : 'Reviewed'} />
          <PlaceRow icon="license" title="Driver’s license" detail={pending ? 'In review' : 'Reviewed'} />
        </View>
      </>
    ) : (
      <>
        <HomeHeading
          title={driver.isOnline ? 'You’re online' : `${greeting(now)}, ${me.firstName}`}
          detail={
            driver.isOnline
              ? 'Keep the app open. Trip requests will show up here.'
              : isPlannedShift(driver.shifts, now)
                ? 'This is one of your planned times. Ready to drive?'
                : 'You’re offline. Go online whenever you’re ready.'
          }
          pose="driver"
        />
        {problem}
        {location === 'off' && !driver.isOnline ? (
          <Button label="Turn on location to drive" onPress={turnOn} />
        ) : (
          onlineButton
        )}
        <View>
          <PlaceRow icon="car" title={car} detail="Your car" />
          <PlaceRow icon="clock" title={planned.join(', ')} detail="When you plan to drive" />
        </View>
      </>
    );

  const trip = ride ?? offer ?? undefined;
  const leg = ride
    ? moving
      ? { from: coords, to: ride.status === 'in_progress' ? ride.dropoff : ride.pickup }
      : undefined
    : offer
      ? { from: offer.pickup, to: offer.dropoff }
      : undefined;

  return (
    <HomeLayout coords={coords} pickup={trip?.pickup} dropoff={trip?.dropoff} leg={leg}>
      {sharing && <KeepAwake />}
      {location === 'off' && sharing && (
        <PlaceRow
          icon="locationOff"
          title="Location is off"
          detail={ride ? 'Turn it on so your passenger can see you' : 'Turn it on, or we can’t send you trips'}
          onPress={turnOn}
          highlighted
        />
      )}
      {ride === undefined && driver.isOnline ? (
        <ActivityIndicator accessibilityLabel="Loading" color={theme.textSecondary} style={{ minHeight: 120 }} />
      ) : ride ? (
        <DriverRide key={ride.id} ride={ride} coords={coords} />
      ) : offer ? (
        <DriverOffer key={offer.id} offer={offer} />
      ) : (
        idle
      )}
    </HomeLayout>
  );
}
