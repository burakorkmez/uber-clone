import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type TextInputInstance } from 'react-native';

import { Field } from '@/components/field';
import { StepScreen } from '@/components/step-screen';
import { ThemedText } from '@/components/themed-text';
import { checkCarText, checkPlate, checkYear, digitsOnly } from '@/convex/validation';
import { useTheme } from '@/hooks/use-theme';
import { useOnboarding } from '@/lib/onboarding';

const colors = {
  Black: '#17181A',
  White: '#FFFFFF',
  Silver: '#C3C7CC',
  Gray: '#74797F',
  Blue: '#2F5FA8',
  Red: '#B4282D',
  Green: '#2F6B4A',
  Brown: '#76543B',
};

export default function Car() {
  const theme = useTheme();
  // Two fields per row, or one when the text is very large.
  const { fontScale } = useWindowDimensions();
  const half = { flexGrow: 1, flexBasis: fontScale > 1.5 ? '100%' : 0 } as const;
  const { draft, update, next } = useOnboarding('car');
  const model = useRef<TextInputInstance>(null);
  const year = useRef<TextInputInstance>(null);
  const plate = useRef<TextInputInstance>(null);
  const yearProblem = checkYear(Number(draft.year));
  const valid =
    !checkCarText(draft.make) &&
    !checkCarText(draft.model) &&
    !yearProblem &&
    !checkPlate(draft.plate) &&
    !!draft.color;

  return (
    <StepScreen
      title="What do you drive?"
      subtitle="Passengers use this to find your car at pickup."
      action={{ label: 'Continue', onPress: next, disabled: !valid }}>
      <View style={styles.pair}>
        <Field
          style={half}
          label="Make"
          placeholder="Toyota"
          value={draft.make}
          onChangeText={(make) => update({ make })}
          problem={checkCarText(draft.make)}
          autoCapitalize="words"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => model.current?.focus()}
        />
        <Field
          ref={model}
          style={half}
          label="Model"
          placeholder="Camry"
          value={draft.model}
          onChangeText={(value) => update({ model: value })}
          problem={checkCarText(draft.model)}
          autoCapitalize="words"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => year.current?.focus()}
        />
      </View>
      <View style={styles.pair}>
        <Field
          ref={year}
          style={half}
          label="Year"
          placeholder={String(new Date().getFullYear() - 3)}
          value={draft.year}
          onChangeText={(value) => {
            const digits = digitsOnly(value).slice(0, 4);
            update({ year: digits });
            if (digits.length === 4 && !checkYear(Number(digits))) plate.current?.focus();
          }}
          problem={yearProblem}
          showError={draft.year.length === 4}
          keyboardType="number-pad"
        />
        <Field
          ref={plate}
          style={half}
          label="License plate"
          placeholder="8ABC123"
          value={draft.plate}
          onChangeText={(value) => update({ plate: value.toUpperCase() })}
          problem={checkPlate(draft.plate)}
          autoCapitalize="characters"
          maxLength={10}
          returnKeyType="done"
        />
      </View>
      <View style={styles.colors}>
        <ThemedText type="small">Color{draft.color ? `: ${draft.color}` : ''}</ThemedText>
        <View style={styles.swatches} accessibilityRole="radiogroup">
          {Object.entries(colors).map(([name, value]) => (
            <Pressable
              key={name}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: draft.color === name }}
              hitSlop={{ top: 6, bottom: 6 }}
              onPress={() => {
                Haptics.selectionAsync();
                update({ color: name });
              }}
              style={[styles.ring, { borderColor: draft.color === name ? theme.text : 'transparent' }]}>
              <View style={[styles.swatch, { backgroundColor: value, borderColor: theme.border }]} />
            </Pressable>
          ))}
        </View>
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  colors: { gap: 6 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginHorizontal: -3 },
  ring: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1 },
});
