import { isClerkAPIResponseError, useSignIn, useSignUp } from '@clerk/expo';
import * as Haptics from 'expo-haptics';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { StepScreen } from '@/components/step-screen';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/error-message';

const LENGTH = 6;
const RESEND_SECONDS = 30;

export default function Code() {
  const theme = useTheme();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const [email] = useState(signIn.identifier);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  /** Returns the failure, or null once the session is active. The root layout then swaps screens. */
  async function signInWith(value: string): Promise<unknown> {
    const { error: failure } = await signIn.emailCode.verifyCode({ code: value });
    if (!failure) {
      if (signIn.status === 'complete') return (await signIn.finalize()).error;
      return new Error(`Unexpected sign-in status: ${signIn.status}`);
    }
    // The code was right, but this email has no account yet, so create one.
    if (isClerkAPIResponseError(failure) && failure.errors[0]?.code === 'sign_up_if_missing_transfer') {
      const { error: signUpFailure } = await signUp.create({ transfer: true });
      if (signUpFailure) return signUpFailure;
      if (signUp.status === 'complete') return (await signUp.finalize()).error;
      return new Error(`Unexpected sign-up status: ${signUp.status}`);
    }
    return failure;
  }

  async function verify(value: string) {
    if (busy || value.length !== LENGTH) return;
    setBusy(true);
    setError(null);
    let failure: unknown;
    try {
      failure = await signInWith(value);
    } catch (e) {
      failure = e;
    }
    // On success it stays busy until the next screen replaces this one.
    if (failure) {
      setBusy(false);
      setError(errorMessage(failure));
      setCode('');
    }
    Haptics.notificationAsync(
      failure ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success,
    );
  }

  async function resend() {
    setError(null);
    setCode('');
    setWait(RESEND_SECONDS);
    const { error: failure } = await signIn.emailCode.sendCode();
    if (failure) {
      setError(errorMessage(failure));
      setWait(0);
    }
  }

  // Opened without an email, for example after the app reloads.
  if (!email) return <Redirect href="/" />;

  return (
    <StepScreen
      title="Check your email"
      subtitle={`Enter the code we sent to ${email}`}
      pose="mail"
      error={error}
      action={{ label: 'Sign in', onPress: () => verify(code), busy, disabled: code.length !== LENGTH }}
      footer={
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: wait > 0 }}
          disabled={wait > 0 || busy}
          onPress={resend}
          hitSlop={8}
          style={styles.resend}>
          <ThemedText type="small" color={wait > 0 ? 'textSecondary' : 'text'} style={styles.tabular}>
            {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
          </ThemedText>
        </Pressable>
      }>
      <View>
        <View
          style={styles.cells}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden>
          {Array.from({ length: LENGTH }, (_, i) => (
            <View
              key={i}
              style={[
                styles.cell,
                { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundElement },
                i === code.length && { borderColor: theme.text },
                error && { borderColor: theme.danger },
              ]}>
              <ThemedText style={styles.digit} maxFontSizeMultiplier={1.4}>
                {code[i] ?? ''}
              </ThemedText>
            </View>
          ))}
        </View>
        {/* One real field over the boxes, so paste and email autofill both work. */}
        <TextInput
          value={code}
          onChangeText={(value) => {
            if (busy) return; // ignoring input, not disabling the field, keeps the keyboard open
            const digits = value.replace(/\D/g, '').slice(0, LENGTH);
            setCode(digits);
            if (digits) setError(null);
            verify(digits);
          }}
          accessibilityLabel="6-digit code"
          autoFocus
          caretHidden
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          style={[StyleSheet.absoluteFill, styles.field]}
        />
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  cells: { flexDirection: 'row', gap: 8 },
  cell: {
    flex: 1,
    minHeight: 60,
    borderWidth: 2,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: { fontSize: 24, lineHeight: 30, fontWeight: 600, fontVariant: ['tabular-nums'] },
  field: { color: 'transparent', fontSize: 1 },
  resend: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
});
