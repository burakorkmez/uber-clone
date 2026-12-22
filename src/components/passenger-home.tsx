import { useQuery } from 'convex/react';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { HomeHeading } from '@/components/home-heading';
import { HomeLayout } from '@/components/home-layout';
import { Icon } from '@/components/icon';
import { PassengerRide } from '@/components/passenger-ride';
import { PlaceRow } from '@/components/place-row';
import { PlaceSearch } from '@/components/place-search';
import { ThemedText } from '@/components/themed-text';
import { TripReview } from '@/components/trip-review';
import { Spacing } from '@/constants/theme';
import { api } from '@/convex/_generated/api';
import { useTheme } from '@/hooks/use-theme';
import { useCoords } from '@/lib/location';
import { isFirstVisit, useMe } from '@/lib/me';
import { greeting, suggestTrip } from '@/lib/personalize';
import { placeAt, type Place } from '@/lib/places';
import { useStatusHaptics } from '@/lib/ride';
import { useSavePlace } from '@/lib/save-place';

const searchTitles = { search: 'Where to?', pickup: 'Pickup address', home: 'Home address', work: 'Work address' };

const { Success, Warning } = Haptics.NotificationFeedbackType;
const feel = { accepted: Success, arrived: Success, in_progress: Success, completed: Success, no_drivers: Warning, lost: Warning };

export function PassengerHome() {
  const theme = useTheme();
  const me = useMe();
  const { coords, status, turnOn } = useCoords();
  const { save, error } = useSavePlace();
  const [searching, setSearching] = useState<keyof typeof searchTitles | null>(null);
  const [pickup, setPickup] = useState<Place>();
  const [dropoff, setDropoff] = useState<Place>();

  const ride = useQuery(api.rides.current);
  const car = useQuery(api.rides.driverLocation, ride?.driver ? { rideId: ride.id } : 'skip') ?? undefined;
  useStatusHaptics(ride && (ride.status === 'searching' && ride.lostDriver ? 'lost' : ride.status), feel);

  // Pick them up where they are, unless they choose another spot.
  useEffect(() => {
    if (!dropoff || pickup || !coords) return;
    let stopped = false;
    placeAt(coords).then((place) => {
      if (!stopped) setPickup(place);
    });
    return () => {
      stopped = true;
    };
  }, [dropoff, pickup, coords]);

  function clearTrip() {
    setPickup(undefined);
    setDropoff(undefined);
  }

  // Once it's a ride, the draft has done its job.
  const [draftFor, setDraftFor] = useState(ride?.id);
  if (ride?.id !== draftFor) {
    setDraftFor(ride?.id);
    if (ride) clearTrip();
  }

  const now = new Date();
  const suggestion = suggestTrip(me.uses, now);

  function go(to: 'home' | 'work') {
    const saved = me[to];
    if (saved) setDropoff(saved);
    else setSearching(to);
  }

  function pick(place: Place) {
    setSearching(null);
    if (searching === 'home' || searching === 'work') save(searching, place);
    else if (searching === 'pickup') setPickup(place);
    else setDropoff(place);
  }

  const trip = ride ?? { pickup, dropoff };
  const driving = ride?.status === 'accepted' || ride?.status === 'arrived' || ride?.status === 'in_progress';
  const leg = driving
    ? { from: car, to: ride.status === 'in_progress' ? ride.dropoff : ride.pickup }
    : trip.dropoff && { from: trip.pickup, to: trip.dropoff };

  return (
    <>
      <HomeLayout coords={coords} pickup={trip.pickup} dropoff={trip.dropoff} car={car} leg={leg}>
        {ride === undefined ? (
          <ActivityIndicator accessibilityLabel="Loading" color={theme.textSecondary} style={styles.loading} />
        ) : ride ? (
          <PassengerRide key={ride.id} ride={ride} car={car} />
        ) : dropoff ? (
          <TripReview
            pickup={pickup}
            dropoff={dropoff}
            locating={status !== 'off'}
            onChange={setSearching}
            onClose={clearTrip}
          />
        ) : (
          <>
            <HomeHeading
              title={isFirstVisit() ? `Welcome, ${me.firstName}` : `${greeting(now)}, ${me.firstName}`}
              detail={isFirstVisit() ? 'You’re all set. Where are we going first?' : undefined}
              pose={isFirstVisit() ? 'wave' : undefined}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Where to?"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setSearching('search');
              }}
              style={({ pressed }) => [
                styles.search,
                { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.6 : 1 },
              ]}>
              <Icon name="search" size={22} />
              <ThemedText type="button" style={styles.searchText}>
                Where to?
              </ThemedText>
            </Pressable>
            {error && (
              <ThemedText type="small" color="danger" accessibilityLiveRegion="polite">
                {error}
              </ThemedText>
            )}
            {status === 'off' && (
              <PlaceRow
                icon="locationOff"
                title="Location is off"
                detail="Turn it on so we can find your pickup spot"
                onPress={turnOn}
              />
            )}
            <View>
              {suggestion && (
                <PlaceRow
                  {...suggestion}
                  highlighted
                  onPress={() => (suggestion.to === 'search' ? setSearching('search') : go(suggestion.to))}
                />
              )}
              <PlaceRow icon="home" title="Home" detail={me.home?.address ?? 'Add address'} onPress={() => go('home')} />
              <PlaceRow icon="work" title="Work" detail={me.work?.address ?? 'Add address'} onPress={() => go('work')} />
            </View>
          </>
        )}
      </HomeLayout>
      <PlaceSearch
        visible={searching !== null}
        title={searchTitles[searching ?? 'search']}
        onClose={() => setSearching(null)}
        onPick={pick}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { minHeight: 120 },
  search: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.three + Spacing.one,
    borderRadius: 30,
  },
  searchText: { fontSize: 20, lineHeight: 26 },
});
