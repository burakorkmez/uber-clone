import { useSignIn } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { StepScreen } from '@/components/step-screen';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/error-message';

export default function Email() {
  const theme = useTheme();
  const { signIn } = useSignIn();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^\S+@\S+\.\S+$/.test(email.trim());

  async function sendCode() {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      // Works for new and returning people: unknown emails become a sign-up after the code is checked.
      const created = await signIn.create({ identifier: email.trim(), signUpIfMissing: true });
      const failure = created.error ?? (await signIn.emailCode.sendCode()).error;
      if (failure) setError(errorMessage(failure));
      else router.push('/code');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <StepScreen
      title="What’s your email?"
      subtitle="We’ll send you a 6-digit code. No password needed."
      pose="phone"
      error={error}
      action={{ label: 'Send code', onPress: sendCode, busy, disabled: !valid }}>
      <TextInput
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setError(null);
        }}
        onSubmitEditing={sendCode}
        placeholder="you@example.com"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Email address"
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        returnKeyType="send"
        selectionColor={theme.accent}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.backgroundElement,
            borderColor: error ? theme.danger : theme.text,
          },
        ]}
      />
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 56,
    paddingHorizontal: Spacing.three,
    borderWidth: 2,
    borderRadius: 12,
    borderCurve: 'continuous',
    fontSize: 17,
  },
});
