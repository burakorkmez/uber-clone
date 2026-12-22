import { View } from 'react-native';

import { Field } from '@/components/field';
import { OptionRow } from '@/components/option-row';
import { StepScreen } from '@/components/step-screen';
import { checkLicense } from '@/convex/validation';
import { REQUIREMENTS, toggle, useOnboarding } from '@/lib/onboarding';

export default function License() {
  const { draft, update, next } = useOnboarding('license');
  const problem = checkLicense(draft.licenseNumber);
  const confirmed = REQUIREMENTS.every((item) => draft.confirmed.includes(item));

  return (
    <StepScreen
      title="Your driver’s license"
      subtitle="We check this before your first trip. Passengers never see it."
      action={{ label: 'Continue', onPress: next, disabled: !!problem || !confirmed }}>
      <Field
        label="License number"
        value={draft.licenseNumber}
        onChangeText={(value) => update({ licenseNumber: value.toUpperCase() })}
        problem={problem}
        autoCapitalize="characters"
        maxLength={24}
        returnKeyType="done"
      />
      <View style={{ gap: 10 }}>
        {REQUIREMENTS.map((item) => (
          <OptionRow
            key={item}
            title={item}
            selected={draft.confirmed.includes(item)}
            onPress={() => update({ confirmed: toggle(draft.confirmed, item) })}
          />
        ))}
      </View>
    </StepScreen>
  );
}
