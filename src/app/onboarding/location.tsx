import * as Location from 'expo-location';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Miles } from '@/components/miles';
import { StepScreen } from '@/components/step-screen';
import { useOnboarding } from '@/lib/onboarding';

export default function LocationStep() {
  const { draft, next, busy, error } = useOnboarding('location');
  const [asking, setAsking] = useState(false);
  const driver = draft.role === 'driver';

  // One button that always leads to the system question, as Apple requires. Either answer moves on.
  async function ask() {
    setAsking(true);
    await Location.requestForegroundPermissionsAsync().catch(() => {});
    setAsking(false);
    next();
  }

  return (
    <StepScreen
      title={driver ? 'Get matched with trips nearby' : 'Get picked up where you are'}
      subtitle={
        driver
          ? 'We use your location while the app is open, to send you close trips and show passengers you’re on the way.'
          : 'We use your location while the app is open, to set your pickup spot and show your driver where to stop.'
      }
      error={error}
      action={{ label: 'Continue', onPress: ask, busy: busy || asking }}>
      <Miles pose="pin" style={styles.miles} />
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  miles: { flex: 1, minHeight: 260, maxHeight: 420, width: '100%', marginVertical: 'auto' },
});
