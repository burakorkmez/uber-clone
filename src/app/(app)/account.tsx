import { useClerk, useUser } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { PlaceRow } from '@/components/place-row';
import { PlaceSearch } from '@/components/place-search';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/error-message';
import { formatPhone } from '@/lib/format';
import { useMe } from '@/lib/me';
import { useSavePlace } from '@/lib/save-place';

export default function Account() {
  const theme = useTheme();
  const me = useMe();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { save, error: placeError } = useSavePlace();
  const [editing, setEditing] = useState<'home' | 'work' | null>(null);
  const car = me.driver?.vehicle;
  const problem = error ?? placeError;

  async function leave() {
    setBusy(true);
    setError(null);
    try {
      await signOut();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <ThemedText type="title" accessibilityRole="header" style={styles.title}>
          {me.firstName} {me.lastName}
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={14}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <ScrollView>
        <PlaceRow
          icon="person"
          title={me.role === 'driver' ? 'Driver' : 'Passenger'}
          detail={user?.primaryEmailAddress?.emailAddress}
        />
        <PlaceRow icon="phone" title={`+1 ${formatPhone(me.phone)}`} detail="Mobile number" />
        {car && <PlaceRow icon="car" title={`${car.year} ${car.make} ${car.model}`} detail={`${car.color}, ${car.plate}`} />}
        {me.role === 'rider' && (
          <>
            <PlaceRow icon="home" title="Change home address" detail={me.home?.address} onPress={() => setEditing('home')} />
            <PlaceRow icon="work" title="Change work address" detail={me.work?.address} onPress={() => setEditing('work')} />
          </>
        )}
      </ScrollView>
      <PlaceSearch
        visible={editing !== null}
        title={editing === 'work' ? 'Work address' : 'Home address'}
        onClose={() => setEditing(null)}
        onPick={(place) => {
          if (editing) save(editing, place);
          setEditing(null);
        }}
      />
      {problem && (
        <ThemedText type="small" color="danger" accessibilityLiveRegion="polite">
          {problem}
        </ThemedText>
      )}
      <Button label="Sign out" variant="secondary" busy={busy} onPress={leave} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: Spacing.three + Spacing.one, gap: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { flex: 1 },
});
