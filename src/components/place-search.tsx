import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { PlaceRow } from '@/components/place-row';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { searchPlaces, type Place } from '@/lib/places';

type Props = { title: string; onClose: () => void; onPick: (place: Place) => void };

export function PlaceSearch({ visible, ...props }: Props & { visible: boolean }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <SafeAreaProvider>
        <Search {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Search({ title, onClose, onPick }: Props) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<'idle' | 'searching' | 'done' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef('');

  useEffect(() => () => clearTimeout(timer.current), []);

  async function search(query: string) {
    let next: Place[] = [];
    let failed = false;
    try {
      next = await searchPlaces(query);
    } catch {
      failed = true;
    }
    if (latest.current !== query) return; // they've typed more since
    setResults(next);
    setStatus(failed ? 'failed' : 'done');
  }

  function change(value: string) {
    setText(value);
    clearTimeout(timer.current);
    const query = value.trim();
    latest.current = query;
    if (query.length < 4) {
      setResults([]);
      setStatus('idle');
      return;
    }
    setStatus('searching');
    timer.current = setTimeout(() => search(query), 500); // phones limit how often they look addresses up
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <ThemedText type="button" accessibilityRole="header" style={styles.title}>
          {title}
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={14}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <View style={[styles.box, { backgroundColor: theme.backgroundElement }]}>
        <Icon name="search" size={20} color="textSecondary" />
        <TextInput
          autoFocus
          accessibilityLabel={title}
          value={text}
          onChangeText={change}
          placeholder="Street address and city"
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.accent}
          autoCorrect={false}
          autoCapitalize="words"
          autoComplete="street-address"
          textContentType="fullStreetAddress"
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.input, { color: theme.text }]}
        />
        {status === 'searching' && <ActivityIndicator color={theme.textSecondary} />}
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {results.map((place) => (
          <PlaceRow
            key={`${place.latitude},${place.longitude}`}
            icon="place"
            title={place.address}
            onPress={() => onPick(place)}
          />
        ))}
        {status === 'done' && !results.length && (
          <ThemedText color="textSecondary" style={styles.message} accessibilityLiveRegion="polite">
            No match for that. Try the street number, street name and city.
          </ThemedText>
        )}
        {status === 'failed' && (
          <ThemedText color="danger" style={styles.message} accessibilityLiveRegion="polite">
            We couldn’t search just now. Check your connection and that location is on, then try again.
          </ThemedText>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: Spacing.three + Spacing.one },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, fontSize: 20, lineHeight: 26, fontWeight: 700 },
  box: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    borderRadius: 12,
    borderCurve: 'continuous',
  },
  input: { flex: 1, minHeight: 52, fontSize: 17 },
  message: { paddingVertical: Spacing.three },
});
