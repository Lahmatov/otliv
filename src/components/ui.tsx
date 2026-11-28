import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Children, Fragment, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { radius, spacing, type, useTheme } from '../theme';

type SymbolName = Extract<SymbolViewProps['name'], { ios?: unknown }>;

/** Системная иконка: SF Symbol на iOS, Material Symbol на Android и в вебе. */
export function Icon({ name, size = 22, color, style }: { name: { ios: SymbolName['ios']; android: SymbolName['android'] }; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <SymbolView name={{ ios: name.ios, android: name.android, web: name.android }} size={size} tintColor={color ?? c.tint} style={[{ width: size, height: size }, style]} />;
}

type Variant = keyof typeof type;

export function Txt({ variant = 'body', color, style, ...rest }: TextProps & { variant?: Variant; color?: string }) {
  const c = useTheme();
  return <Text {...rest} style={[type[variant] as TextStyle, { color: color ?? c.label }, style]} />;
}

/** Экран со скроллом: учитывает прозрачный заголовок iOS (большой заголовок сворачивается при прокрутке). */
export function Screen({ children, contentStyle, ...rest }: ScrollViewProps & { children: ReactNode; contentStyle?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={[{ padding: spacing.l, paddingBottom: spacing.xxl * 2, gap: spacing.xl }, contentStyle]}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <View style={[{ backgroundColor: c.card, borderRadius: radius.l, padding: spacing.l, overflow: 'hidden' }, style]}>{children}</View>;
}

/** Секция сгруппированного списка (как в «Настройках» iOS / Material lists). */
export function Section({ title, footer, children, inset = spacing.l }: { title?: string; footer?: string; children: ReactNode; inset?: number }) {
  const c = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View>
      {title ? (
        <Txt variant="subheadline" color={c.secondaryLabel} style={{ fontWeight: '600', marginHorizontal: spacing.l, marginBottom: spacing.s }} accessibilityRole="header">
          {title}
        </Txt>
      ) : null}
      <View style={{ backgroundColor: c.card, borderRadius: radius.l, overflow: 'hidden' }}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {child}
            {i < items.length - 1 ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.separator, marginLeft: inset }} /> : null}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Txt variant="footnote" color={c.secondaryLabel} style={{ marginHorizontal: spacing.l, marginTop: spacing.s }}>
          {footer}
        </Txt>
      ) : null}
    </View>
  );
}

interface RowProps {
  title: string;
  subtitle?: string;
  value?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  checked?: boolean;
  destructive?: boolean;
  tint?: boolean;
  accessibilityLabel?: string;
}

/** Строка списка: иконка, заголовок, подзаголовок, значение, шеврон или галочка. */
export function Row({ title, subtitle, value, leading, trailing, onPress, chevron, checked, destructive, tint, accessibilityLabel }: RowProps) {
  const c = useTheme();
  const titleColor = destructive ? c.red : tint ? c.tint : c.label;
  const body = (
    <View style={styles.row}>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt color={titleColor}>{title}</Txt>
        {subtitle ? (
          <Txt variant="subheadline" color={c.secondaryLabel}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {value ? <Txt color={c.secondaryLabel}>{value}</Txt> : null}
      {trailing}
      {checked ? <Icon name={{ ios: 'checkmark', android: 'check' }} size={18} /> : null}
      {chevron ? <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} size={14} color={c.tertiaryLabel} /> : null}
    </View>
  );
  if (!onPress) return <View accessible accessibilityLabel={accessibilityLabel}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ selected: !!checked }}
      android_ripple={{ color: c.fill }}
      style={({ pressed }) => (pressed && Platform.OS === 'ios' ? { backgroundColor: c.fill } : null)}
    >
      {body}
    </Pressable>
  );
}

/** Квадратная цветная плашка с иконкой для строк списка (как в «Настройках» iOS). */
export function IconBadge({ name, color }: { name: { ios: SymbolName['ios']; android: SymbolName['android'] }; color: string }) {
  return (
    <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={17} color="#FFFFFF" />
    </View>
  );
}

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'filled' | 'tinted' | 'plain' | 'destructive';
  icon?: { ios: SymbolName['ios']; android: SymbolName['android'] };
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  /** Показать только иконку (title остаётся подписью для VoiceOver/TalkBack). */
  iconOnly?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

/** Кнопка-капсула: filled — главное действие, tinted — второстепенное, plain — текстовое. */
export function Button({ title, onPress, variant = 'filled', icon, loading, disabled, compact, iconOnly, style, accessibilityHint }: ButtonProps) {
  const c = useTheme();
  const bg = variant === 'filled' ? c.tint : variant === 'tinted' ? c.tintSoft : variant === 'destructive' ? (c.dark ? 'rgba(255,69,58,0.18)' : 'rgba(255,59,48,0.12)') : 'transparent';
  const fg = variant === 'filled' ? c.onTint : variant === 'destructive' ? c.red : c.tint;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      android_ripple={{ color: c.fill, borderless: false }}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed && Platform.OS === 'ios' ? 0.7 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
          {icon ? <Icon name={icon} size={compact ? 16 : 19} color={fg} /> : null}
          {iconOnly ? null : <Txt variant={compact ? 'subheadline' : 'headline'} color={fg} style={compact ? { fontWeight: '600' } : null}>
            {title}
          </Txt>}
        </View>
      )}
    </Pressable>
  );
}

export function Chip({ label, color, selected, onPress }: { label: string; color?: string; selected?: boolean; onPress?: () => void }) {
  const c = useTheme();
  const bg = selected ? c.tint : color ?? c.fill;
  const fg = selected ? c.onTint : c.label;
  const inner = (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Txt variant="footnote" color={fg} style={{ fontWeight: '600' }}>
        {label}
      </Txt>
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!selected }} accessibilityLabel={label}>
      {inner}
    </Pressable>
  );
}

/** Полоска характеристики. */
export function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  const c = useTheme();
  return (
    <View style={styles.statRow} accessible accessibilityLabel={`${label}: ${value} / 100`}>
      <Txt variant="subheadline" style={{ width: 92 }}>
        {label}
      </Txt>
      <View style={[styles.statTrack, { backgroundColor: c.fill }]}>
        <View style={{ height: '100%', width: `${Math.max(3, value)}%`, backgroundColor: color, borderRadius: 4 }} />
      </View>
      <Txt variant="subheadline" color={c.secondaryLabel} style={{ width: 32, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
        {value}
      </Txt>
    </View>
  );
}

/** Пустое состояние / подсказка по центру с иконкой. */
export function EmptyState({ icon, title, body, action }: { icon: { ios: SymbolName['ios']; android: SymbolName['android'] }; title: string; body: string; action?: ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: spacing.xxl, gap: spacing.m }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.tintSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={34} />
      </View>
      <Txt variant="title2" style={{ textAlign: 'center' }}>
        {title}
      </Txt>
      <Txt color={c.secondaryLabel} style={{ textAlign: 'center' }}>
        {body}
      </Txt>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, minHeight: 48, paddingHorizontal: spacing.l, paddingVertical: 11 },
  button: { minHeight: 50, paddingHorizontal: spacing.xl, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  buttonCompact: { minHeight: 36, paddingHorizontal: spacing.l, flexShrink: 0 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginVertical: 4 },
  statTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
});
