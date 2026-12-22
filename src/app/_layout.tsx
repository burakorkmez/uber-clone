import 'react-native-get-random-values'; // must come first: Convex needs secure random numbers

import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { ConvexReactClient, useConvexAuth, useQuery } from 'convex/react';
import { ConvexProviderWithClerk } from 'convex/react-clerk';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Miles } from '@/components/miles';
import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { api } from '@/convex/_generated/api';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { MeProvider, type Me } from '@/lib/me';

SplashScreen.preventAutoHideAsync();

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error('Add EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY to .env.local, then restart the dev server.');
}

const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!convexUrl) {
  throw new Error(
    'Run "npx convex dev" to add EXPO_PUBLIC_CONVEX_URL to .env.local, then restart the dev server.',
  );
}
const convex = new ConvexReactClient(convexUrl);

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];

  return (
    <ClerkProvider publishableKey={publishableKey!} tokenCache={tokenCache}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <KeyboardProvider>
          <ThemeProvider
            value={{
              ...base,
              colors: {
                ...base.colors,
                background: colors.background,
                text: colors.text,
                primary: colors.text,
              },
            }}>
            <StatusBar style="auto" />
            <RootNavigator />
          </ThemeProvider>
        </KeyboardProvider>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

/** Signed out: sign-in. Signed in without a record: onboarding. Otherwise: the app. */
function RootNavigator() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  // Skip until Convex has checked the Clerk token, otherwise the first answer is always "no record".
  const { isAuthenticated } = useConvexAuth();
  const fresh = useQuery(api.users.me, isSignedIn && isAuthenticated ? {} : 'skip');

  // Keep the last answer, so a brief reconnect never throws someone out of the app.
  const [last, setLast] = useState<{ userId: string; me: Me | null }>();
  if (userId && fresh !== undefined && (last?.userId !== userId || last.me !== fresh)) {
    setLast({ userId, me: fresh });
  }
  const me = last && last.userId === userId ? last.me : undefined;

  const ready = isLoaded && (!isSignedIn || me !== undefined);
  const [started, setStarted] = useState(false);
  if (ready && !started) setStarted(true);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (ready) {
      SplashScreen.hide();
      return;
    }
    // Nothing loads without a connection. Say so instead of sitting on the splash screen.
    const timer = setTimeout(() => {
      setSlow(true);
      SplashScreen.hide();
    }, 8000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [ready]);

  if (!ready && slow) return <Connecting />;
  if (!started) return null;

  return (
    <MeProvider value={last?.me ?? null}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!!isSignedIn && !!me}>
          <Stack.Screen name="(app)" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={!!isSignedIn && me === null}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        {/* Stays up for the moment between signing in and knowing where to go next. */}
        <Stack.Protected guard={!isSignedIn || me === undefined}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </MeProvider>
  );
}

function Connecting() {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.connecting, { backgroundColor: theme.background }]}>
      <Miles pose="phone" style={styles.miles} />
      <ThemedText type="title" style={styles.center}>
        Still connecting
      </ThemedText>
      <ThemedText color="textSecondary" style={styles.center}>
        Check your internet connection. We’ll carry on as soon as you’re back online.
      </ThemedText>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  connecting: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  miles: { width: 180, height: 240, marginBottom: Spacing.three },
  center: { textAlign: 'center' },
});
