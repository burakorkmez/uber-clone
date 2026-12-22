import { View } from 'react-native';

import { OptionRow } from '@/components/option-row';
import { StepScreen } from '@/components/step-screen';
import { toggle, useOnboarding } from '@/lib/onboarding';
import { shifts } from '@/lib/personalize';

export default function Shifts() {
  const { draft, update, next } = useOnboarding('shifts');
  return (
    <StepScreen
      title="When do you plan to drive?"
      subtitle="This is only a guide. You can go online whenever you like."
      action={{ label: 'Continue', onPress: next, disabled: !draft.shifts.length }}>
      <View style={{ gap: 10 }}>
        {shifts.map(({ shift, icon, title, detail }) => (
          <OptionRow
            key={shift}
            icon={icon}
            title={title}
            detail={detail}
            selected={draft.shifts.includes(shift)}
            onPress={() => update({ shifts: toggle(draft.shifts, shift) })}
          />
        ))}
      </View>
    </StepScreen>
  );
}
