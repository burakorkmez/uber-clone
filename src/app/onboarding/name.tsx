import { useUser } from '@clerk/expo';
import { useRef } from 'react';
import type { TextInputInstance } from 'react-native';

import { Field } from '@/components/field';
import { StepScreen } from '@/components/step-screen';
import { checkName } from '@/convex/validation';
import { useOnboarding } from '@/lib/onboarding';

export default function Name() {
  const { draft, update, next } = useOnboarding('name');
  const { user } = useUser();
  const last = useRef<TextInputInstance>(null);
  // Apple and Google usually share a name, so start from that.
  const firstName = draft.firstName || user?.firstName || '';
  const lastName = draft.lastName || user?.lastName || '';
  const valid = !checkName(firstName) && !checkName(lastName);

  function submit() {
    if (!valid) return;
    update({ firstName, lastName });
    next();
  }

  return (
    <StepScreen
      title="What’s your name?"
      subtitle={
        draft.role === 'driver'
          ? 'Use the name on your driver’s license. Passengers only see your first name.'
          : 'Your driver will ask for you by first name at pickup.'
      }
      action={{ label: 'Continue', onPress: submit, disabled: !valid }}>
      <Field
        label="First name"
        value={firstName}
        onChangeText={(value) => update({ firstName: value })}
        problem={checkName(firstName)}
        autoFocus
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => last.current?.focus()}
      />
      <Field
        ref={last}
        label="Last name"
        value={lastName}
        onChangeText={(value) => update({ lastName: value })}
        problem={checkName(lastName)}
        autoCapitalize="words"
        autoComplete="family-name"
        textContentType="familyName"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={submit}
      />
    </StepScreen>
  );
}
