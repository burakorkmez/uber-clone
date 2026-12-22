import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PlaceRow } from '@/components/place-row';
import { PlaceSearch } from '@/components/place-search';
import { StepScreen } from '@/components/step-screen';
import { Spacing } from '@/constants/theme';
import { useOnboarding } from '@/lib/onboarding';

export default function Places() {
  const { draft, update, next, busy, error } = useOnboarding('places');
  const [editing, setEditing] = useState<'home' | 'work' | null>(null);

  return (
    <StepScreen
      title="Where do you go most?"
      subtitle="Save them now, and they’ll be one tap away on your home screen."
      pose="passenger"
      error={error}
      action={{ label: draft.home || draft.work ? 'Finish' : 'Skip and finish', onPress: next, busy }}>
      <View style={styles.rows}>
        <PlaceRow icon="home" title="Home" detail={draft.home?.address ?? 'Add address'} onPress={() => setEditing('home')} />
        <PlaceRow icon="work" title="Work" detail={draft.work?.address ?? 'Add address'} onPress={() => setEditing('work')} />
      </View>
      <PlaceSearch
        visible={editing !== null}
        title={editing === 'work' ? 'Work address' : 'Home address'}
        onClose={() => setEditing(null)}
        onPick={(place) => {
          if (editing) update({ [editing]: place });
          setEditing(null);
        }}
      />
    </StepScreen>
  );
}

const styles = StyleSheet.create({ rows: { gap: Spacing.two } });
