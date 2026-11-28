import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { border, cartoonShadow, colors, fonts, radius } from '../theme';

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Body({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text style={[styles.body, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Card({ children, style, color = colors.white }: { children: ReactNode; style?: StyleProp<ViewStyle>; color?: string }) {
  return <View style={[styles.card, { backgroundColor: color }, style]}>{children}</View>;
}

interface ButtonProps {
  label: string;
  emoji?: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

/** Большая «конфетная» кнопка с прыжком при нажатии. */
export function CartoonButton({ label, emoji, onPress, color = colors.sun, disabled, loading, small, style, accessibilityHint }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: color, opacity: disabled ? 0.5 : 1 },
        pressed && { transform: [{ translateY: 3 }], shadowOffset: { width: 0, height: 1 } },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.ink} />
      ) : (
        <Text style={[styles.buttonText, small && { fontSize: 16 }]}>
          {emoji ? `${emoji}  ` : ''}
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Pill({ text, color }: { text: string; color: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: color }]}>
      <Text style={styles.pillText}>{text}</Text>
    </View>
  );
}

/** Полоска характеристики как в карточной игре. */
export function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.statRow} accessible accessibilityLabel={`${label}: ${value} из 100`}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statTrack}>
        <View style={[styles.statFill, { width: `${Math.max(4, value)}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.bold, fontSize: 28, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 17, color: colors.ink, lineHeight: 24 },
  card: {
    borderWidth: border,
    borderColor: colors.ink,
    borderRadius: radius.l,
    padding: 16,
    ...cartoonShadow,
  },
  button: {
    minHeight: 56,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    borderWidth: border,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...cartoonShadow,
  },
  buttonSmall: { minHeight: 44, paddingHorizontal: 16 },
  buttonText: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.ink,
    alignSelf: 'flex-start',
  },
  pillText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 3 },
  statLabel: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink, width: 84 },
  statTrack: {
    flex: 1,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  statFill: { height: '100%' },
  statValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink, width: 30, textAlign: 'right' },
});
