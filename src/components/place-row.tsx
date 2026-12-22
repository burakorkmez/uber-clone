import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  icon: IconName;
  title: string;
  detail?: string;
  /** Leave out for a row that only shows information. */
  onPress?: () => void;
  highlighted?: boolean;
};

export function PlaceRow({ icon, title, detail, onPress, highlighted }: Props) {
  const theme = useTheme();
  const label = detail ? `${title}, ${detail}` : title;
  const content = (
    <>
      <View style={[styles.icon, { backgroundColor: highlighted ? theme.accent : theme.backgroundElement }]}>
        <Icon name={icon} size={20} color={highlighted ? 'onAccent' : 'text'} />
      </View>
      <View style={styles.text}>
        <ThemedText type="button" numberOfLines={2}>
          {title}
        </ThemedText>
        {detail && (
          <ThemedText type="small" color="textSecondary" numberOfLines={2}>
            {detail}
          </ThemedText>
        )}
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={styles.row}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        highlighted && [styles.highlighted, { backgroundColor: theme.backgroundElement }],
        pressed && { opacity: 0.6 },
      ]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two },
  highlighted: { paddingHorizontal: 12, borderRadius: 14, borderCurve: 'continuous' },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
});
