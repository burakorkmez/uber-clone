import { Field } from '@/components/field';
import { StepScreen } from '@/components/step-screen';
import { checkPhone, digitsOnly } from '@/convex/validation';
import { useOnboarding } from '@/lib/onboarding';
import { formatPhone } from '@/lib/format';

export default function Phone() {
  const { draft, update, next } = useOnboarding('phone');
  const problem = checkPhone(draft.phone);

  return (
    <StepScreen
      title={`Nice to meet you, ${draft.firstName?.trim()}`}
      subtitle="What’s your mobile number? We’ll only use it to reach you about your trips."
      pose="phone"
      action={{ label: 'Continue', onPress: next, disabled: !!problem }}>
      <Field
        label="Mobile number"
        prefix="+1"
        value={formatPhone(draft.phone)}
        // Autofill includes the country code. No US area code starts with 1, so a leading one is always that.
        onChangeText={(value) => update({ phone: digitsOnly(value).replace(/^1/, '') })}
        problem={problem}
        showError={draft.phone.length >= 10}
        placeholder="(415) 555-0123"
        autoFocus
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
    </StepScreen>
  );
}
