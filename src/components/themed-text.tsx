import { StyleSheet, Text, type TextProps } from 'react-native';

import { type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = TextProps & {
  type?: 'title' | 'body' | 'button' | 'small';
  color?: ThemeColor;
};

export function ThemedText({ style, type = 'body', color = 'text', ...rest }: Props) {
  const theme = useTheme();
  return (
    <Text
      // Titles start big, so they need less extra room at large text sizes.
      maxFontSizeMultiplier={type === 'title' ? 1.4 : undefined}
      style={[{ color: theme[color] }, styles[type], style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 30, lineHeight: 36, fontWeight: 700, letterSpacing: -0.6 },
  body: { fontSize: 17, lineHeight: 24, fontWeight: 400 },
  button: { fontSize: 17, lineHeight: 22, fontWeight: 600 },
  small: { fontSize: 14, lineHeight: 20, fontWeight: 500 },
});
