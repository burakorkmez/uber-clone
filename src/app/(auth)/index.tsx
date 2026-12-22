import { useSSO } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppleIcon, GoogleIcon, MailIcon } from '@/components/brand-icons';
import { Button } from '@/components/button';
import { Miles } from '@/components/miles';
import { PICKUP, PickupMap } from '@/components/pickup-map';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/error-message';

const isIOS = process.env.EXPO_OS === 'ios';

type Provider = 'oauth_apple' | 'oauth_google';

export default function SignIn() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { startSSOFlow } = useSSO();
  const [pending, setPending] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ponytail: browser sign-in sheet; switch to Clerk's native Apple/Google hooks once we have a development build.
  async function continueWith(strategy: Provider) {
    setError(null);
    setPending(strategy);
    try {
      const { createdSessionId, setActive, signUp } = await startSSOFlow({ strategy });
      if (createdSessionId) await setActive?.({ session: createdSessionId });
      else if (signUp?.status === 'missing_requirements') {
        setError('That account didn’t share enough details. Try continuing with email.');
      }
      // Otherwise they closed the sheet, which isn't an error.
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(null);
    }
  }

  const milesHeight = Math.min(330, height * 0.36);

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
      bounces={false}
      contentInsetAdjustmentBehavior="never">
      <View style={[styles.hero, { minHeight: milesHeight + PICKUP.y + insets.top }]}>
        <PickupMap />
        <Miles
          pose="wave"
          animated
          style={[styles.miles, { height: milesHeight, width: milesHeight * 0.8 }]}
        />
      </View>

      <View
        style={[
          styles.panel,
          { backgroundColor: theme.background, paddingBottom: insets.bottom + Spacing.three },
        ]}>
        <View style={styles.heading}>
          <ThemedText type="title" accessibilityRole="header">
            Sign in to ride or drive
          </ThemedText>
          <ThemedText color="textSecondary">New here? We’ll create your account as you go.</ThemedText>
        </View>

        {error && (
          <ThemedText type="small" color="danger" accessibilityLiveRegion="polite" selectable>
            {error}
          </ThemedText>
        )}

        <View style={styles.buttons}>
          {isIOS && (
            <Button
              label="Continue with Apple"
              icon={<AppleIcon color={theme.background} />}
              busy={pending === 'oauth_apple'}
              disabled={pending !== null}
              onPress={() => continueWith('oauth_apple')}
            />
          )}
          <Button
            label="Continue with Google"
            variant={isIOS ? 'secondary' : 'primary'}
            icon={<GoogleIcon />}
            busy={pending === 'oauth_google'}
            disabled={pending !== null}
            onPress={() => continueWith('oauth_google')}
          />
          <Button
            label="Continue with email"
            variant="secondary"
            icon={<MailIcon color={theme.text} />}
            disabled={pending !== null}
            onPress={() => {
              setError(null);
              router.push('/email');
            }}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  // Feet on the pickup spot; the panel overlaps the map by 20.
  miles: { marginBottom: PICKUP.y - 14, transform: [{ translateX: PICKUP.x }] },
  panel: {
    marginTop: -20,
    paddingTop: Spacing.four,
    paddingHorizontal: Spacing.three + Spacing.one,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderCurve: 'continuous',
    gap: Spacing.three,
  },
  heading: { gap: Spacing.one },
  buttons: { gap: 10 },
});
