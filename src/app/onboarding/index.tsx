import { useClerk } from '@clerk/expo';
import * as Haptics from 'expo-haptics';
import { Stack } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Miles } from '@/components/miles';
import { StepScreen } from '@/components/step-screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useOnboarding } from '@/lib/onboarding';

const roles = [
  { role: 'rider', pose: 'passenger', title: 'Passenger', detail: 'Get picked up and go anywhere in the city' },
  { role: 'driver', pose: 'driver', title: 'Driver', detail: 'Earn with your own car, on your own hours' },
] as const;

export default function Role() {
  const theme = useTheme();
  const { signOut } = useClerk();
  const { draft, update, next } = useOnboarding('role');

  return (
    <StepScreen
      title="Are you here to ride or drive?"
      subtitle="Choose the one you’ll use. You can’t switch this account later."
      action={{
        label:
          draft.role === 'driver' ? 'Continue as a driver' : draft.role ? 'Continue as a passenger' : 'Continue',
        onPress: next,
        disabled: !draft.role,
      }}>
      <Stack.Screen
        options={{
          // The only way out for someone who signed in with the wrong account.
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={() => signOut()} hitSlop={12} style={styles.signOut}>
              <ThemedText type="small" maxFontSizeMultiplier={1.1}>
                Sign out
              </ThemedText>
            </Pressable>
          ),
        }}
      />
      <View style={styles.cards} accessibilityRole="radiogroup">
        {roles.map(({ role, pose, title, detail }) => {
          const selected = draft.role === role;
          return (
            <Pressable
              key={role}
              accessibilityRole="radio"
              accessibilityLabel={`${title}. ${detail}`}
              accessibilityState={{ checked: selected }}
              onPress={() => {
                Haptics.selectionAsync();
                update({ role });
              }}
              style={[
                styles.card,
                { backgroundColor: theme.backgroundElement, borderColor: selected ? theme.text : 'transparent' },
              ]}>
              <Miles pose={pose} style={styles.miles} />
              <View style={styles.cardText}>
                <ThemedText type="button" maxFontSizeMultiplier={1.3} style={styles.cardTitle}>
                  {title}
                </ThemedText>
                <ThemedText type="small" color="textSecondary">
                  {detail}
                </ThemedText>
              </View>
              {selected && (
                <View style={[styles.check, { backgroundColor: theme.text }]}>
                  <Icon name="check" size={13} color="background" />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  signOut: { paddingHorizontal: Spacing.two },
  cards: { flexDirection: 'row', gap: 12, marginTop: Spacing.two },
  card: {
    flex: 1,
    borderWidth: 3,
    borderRadius: 20,
    borderCurve: 'continuous',
    paddingTop: Spacing.four,
    paddingHorizontal: 12,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
  miles: { width: '100%', height: 200 },
  cardText: { gap: 2 },
  cardTitle: { fontSize: 20, lineHeight: 26, fontWeight: 700 },
  check: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
