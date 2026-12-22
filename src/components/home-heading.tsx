import { StyleSheet, View } from 'react-native';

import { Miles, type MilesPose } from '@/components/miles';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export function HomeHeading({
  title,
  detail,
  pose,
}: {
  title: string;
  detail?: string;
  pose?: MilesPose;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <ThemedText type="title" accessibilityRole="header" style={styles.title}>
          {title}
        </ThemedText>
        {detail && <ThemedText color="textSecondary">{detail}</ThemedText>}
      </View>
      {pose && <Miles pose={pose} animated={pose === 'wave'} style={styles.miles} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1, gap: Spacing.one },
  title: { fontSize: 26, lineHeight: 32 },
  miles: { width: 76, height: 104 },
});
