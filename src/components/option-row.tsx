import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  detail?: string;
  icon?: IconName;
  selected: boolean;
  onPress: () => void;
};

/** One of several answers that can be combined. Selected answers get a thick outline. */
export function OptionRow({ title, detail, icon, selected, onPress }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? theme.backgroundElement : theme.background,
          borderColor: selected ? theme.text : theme.border,
        },
        selected && styles.selected,
      ]}>
      {icon && <Icon name={icon} size={24} />}
      <View style={styles.text}>
        <ThemedText type="button">{title}</ThemedText>
        {detail && (
          <ThemedText type="small" color="textSecondary">
            {detail}
          </ThemedText>
        )}
      </View>
      <View
        style={[
          styles.box,
          { borderColor: selected ? theme.text : theme.textSecondary, backgroundColor: selected ? theme.text : undefined },
        ]}>
        {selected && <Icon name="check" size={13} color="background" />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    // Border and padding add up to the same size either way, so nothing jumps.
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  selected: { borderWidth: 3, paddingVertical: 10, paddingHorizontal: Spacing.three - 2 },
  text: { flex: 1, gap: 1 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
