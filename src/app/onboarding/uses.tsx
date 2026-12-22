import { View } from 'react-native';

import { OptionRow } from '@/components/option-row';
import { StepScreen } from '@/components/step-screen';
import { toggle, useOnboarding } from '@/lib/onboarding';

const options = [
  { use: 'commute', icon: 'work', title: 'Getting to work', detail: 'And back home again' },
  { use: 'nights', icon: 'nights', title: 'Nights out', detail: 'A safe ride home' },
  { use: 'airport', icon: 'airport', title: 'Airport trips', detail: 'Bags included' },
  { use: 'errands', icon: 'errands', title: 'Errands and appointments', detail: 'Shopping, doctor, school' },
] as const;

export default function Uses() {
  const { draft, update, next } = useOnboarding('uses');
  return (
    <StepScreen
      title="What will you ride for?"
      subtitle="Pick any that fit. We’ll suggest the right trip at the right time."
      action={{ label: draft.uses.length ? 'Continue' : 'Skip', onPress: next }}>
      <View style={{ gap: 10 }}>
        {options.map(({ use, ...option }) => (
          <OptionRow
            key={use}
            {...option}
            selected={draft.uses.includes(use)}
            onPress={() => update({ uses: toggle(draft.uses, use) })}
          />
        ))}
      </View>
    </StepScreen>
  );
}
