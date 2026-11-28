import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Children, Fragment, useRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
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
import { radius, shade, spacing, spring, touch, type, useReducedMotion, useTheme, type Palette } from '../theme';

type SymbolName = Extract<SymbolViewProps['name'], { ios?: unknown }>;
export type IconName = { ios: SymbolName['ios']; android: SymbolName['android'] };

/** Системная иконка: SF Symbol на iOS, Material Symbol на Android и в вебе. */
export function Icon({ name, size = 22, color, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <SymbolView name={{ ios: name.ios, android: name.android, web: name.android }} size={size} tintColor={color ?? c.tint} weight="bold" style={[{ width: size, height: size }, style]} />;
}

type Variant = keyof typeof type;

export function Txt({ variant = 'body', color, style, ...rest }: TextProps & { variant?: Variant; color?: string }) {
  const c = useTheme();
  return <Text {...rest} style={[type[variant] as TextStyle, { color: color ?? c.label }, style]} />;
}

/** Мягкая цветная тень (не серая) — по гайду mobile-app-ui-design. */
export function softShadow(c: Palette): ViewStyle {
  return c.dark
    ? { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(232,246,248,0.08)' }
    : { shadowColor: '#0E7C86', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 };
}

/** Экран со скроллом: учитывает прозрачный заголовок iOS (большой заголовок сворачивается при прокрутке). */
export function Screen({ children, contentStyle, ...rest }: ScrollViewProps & { children: ReactNode; contentStyle?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={[{ padding: spacing.l, paddingBottom: spacing.xxl * 3, gap: spacing.xl }, contentStyle]}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <View style={[{ backgroundColor: c.card, borderRadius: radius.l, padding: spacing.l }, softShadow(c), style]}>{children}</View>;
}

/** Секция: игривый заголовок + скруглённая карточка со строками. */
export function Section({ title, footer, children, inset = spacing.l, icon }: { title?: string; footer?: string; children: ReactNode; inset?: number; icon?: IconName }) {
  const c = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginHorizontal: spacing.xs, marginBottom: spacing.s }}>
          {icon ? <Icon name={icon} size={20} /> : null}
          <Txt variant="title3" accessibilityRole="header" style={{ flexShrink: 1 }}>
            {title}
          </Txt>
        </View>
      ) : null}
      <View style={[{ backgroundColor: c.card, borderRadius: radius.l, overflow: 'hidden' }, softShadow(c)]}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {child}
            {i < items.length - 1 ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.separator, marginLeft: inset, marginRight: spacing.l }} /> : null}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Txt variant="footnote" color={c.secondaryLabel} style={{ marginHorizontal: spacing.xs, marginTop: spacing.s }}>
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
        <Txt color={titleColor} style={checked ? { fontFamily: type.headline.fontFamily } : null}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="subheadline" color={c.secondaryLabel}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt variant="callout" color={c.secondaryLabel}>
          {value}
        </Txt>
      ) : null}
      {trailing}
      {checked ? (
        <View style={[styles.check, { backgroundColor: c.tint }]}>
          <Icon name={{ ios: 'checkmark', android: 'check' }} size={14} color={c.onTint} />
        </View>
      ) : null}
      {chevron ? <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} size={16} color={c.tertiaryLabel} /> : null}
    </View>
  );
  if (!onPress) return <View accessible accessibilityLabel={accessibilityLabel}>{body}</View>;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ selected: !!checked }}
      android_ripple={{ color: c.fill }}
      style={({ pressed }) => (pressed && Platform.OS !== 'android' ? { backgroundColor: c.fill } : null)}
    >
      {body}
    </Pressable>
  );
}

/** Круглая цветная плашка с иконкой для строк списка. */
export function IconBadge({ name, color }: { name: IconName; color: string }) {
  return (
    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={18} color="#FFFFFF" />
    </View>
  );
}

/** Пружинное «вдавливание» при нажатии (выключено при «Уменьшить движение»). */
export function usePressSpring() {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(0)).current;
  const to = (toValue: number) => {
    if (reduced) return;
    Animated.spring(v, { toValue, ...spring, useNativeDriver: Platform.OS !== 'web' }).start();
  };
  return { v, onPressIn: () => to(1), onPressOut: () => to(0) };
}

type ButtonVariant = 'filled' | 'coral' | 'sun' | 'tinted' | 'plain' | 'destructive';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  /** Показать только иконку (title остаётся подписью для VoiceOver/TalkBack). */
  iconOnly?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

/** «Пухлая» кнопка-капсула: заливка + нижний край темнее, при нажатии опускается и сжимается до 0.96. */
export function Button({ title, onPress, variant = 'filled', icon, loading, disabled, compact, iconOnly, style, accessibilityHint }: ButtonProps) {
  const c = useTheme();
  const { v, onPressIn, onPressOut } = usePressSpring();
  const fills: Record<ButtonVariant, { bg: string; fg: string; edge?: string }> = {
    filled: { bg: c.tint, fg: c.onTint, edge: shade(c.tint, 0.3) },
    coral: { bg: c.coral, fg: '#0B2A3A', edge: shade(c.coral, 0.25) },
    sun: { bg: c.sun, fg: '#0B2A3A', edge: shade(c.sun, 0.25) },
    tinted: { bg: c.tintSoft, fg: c.tint },
    plain: { bg: 'transparent', fg: c.tint },
    destructive: { bg: c.dark ? 'rgba(255,107,107,0.16)' : 'rgba(229,72,77,0.10)', fg: c.red },
  };
  const f = fills[variant];
  const edge = f.edge ? (compact ? 3 : 4) : 0;
  const height = compact ? touch.min : touch.primary;
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [0, edge] });
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      hitSlop={compact ? 4 : 0}
      style={[{ opacity: disabled ? 0.45 : 1, paddingBottom: edge, flexShrink: 0 }, style]}
    >
      {f.edge ? <View style={[StyleSheet.absoluteFill, { top: edge, borderRadius: radius.pill, backgroundColor: f.edge }]} /> : null}
      <Animated.View
        style={[
          styles.button,
          { minHeight: height, paddingHorizontal: iconOnly ? 0 : compact ? spacing.l : spacing.xl, minWidth: iconOnly ? height : undefined, backgroundColor: f.bg },
          { transform: [{ translateY }, { scale }] },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={f.fg} />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
            {icon ? <Icon name={icon} size={compact ? 18 : 22} color={f.fg} /> : null}
            {iconOnly ? null : (
              <Txt variant={compact ? 'label' : 'title3'} color={f.fg}>
                {title}
              </Txt>
            )}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

export function Chip({ label, color, selected, onPress }: { label: string; color?: string; selected?: boolean; onPress?: () => void }) {
  const c = useTheme();
  const bg = selected ? c.tint : color ?? c.fill;
  const fg = selected ? c.onTint : c.label;
  const inner = (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Txt variant="label" color={fg}>
        {label}
      </Txt>
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      style={({ pressed }) => (pressed ? { transform: [{ scale: 0.96 }] } : null)}
    >
      {inner}
    </Pressable>
  );
}

/** Полоска характеристики. */
export function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  const c = useTheme();
  return (
    <View style={styles.statRow} accessible accessibilityLabel={`${label}: ${value} / 100`}>
      <Txt variant="subheadline" style={{ width: 96 }}>
        {label}
      </Txt>
      <View style={[styles.statTrack, { backgroundColor: c.fill }]}>
        <View style={{ height: '100%', width: `${Math.max(4, value)}%`, backgroundColor: color, borderRadius: 7 }} />
      </View>
      <Txt variant="label" color={c.secondaryLabel} style={{ width: 34, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
        {value}
      </Txt>
    </View>
  );
}

/** Пустое состояние / подсказка с картинкой (маскот или иконка) и действием. */
export function EmptyState({ art, icon, title, body, action }: { art?: ReactNode; icon?: IconName; title: string; body: string; action?: ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: spacing.xl, gap: spacing.m }}>
      {art ??
        (icon ? (
          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: c.tintSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={icon} size={38} />
          </View>
        ) : null)}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, minHeight: 56, paddingHorizontal: spacing.l, paddingVertical: spacing.m },
  button: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: radius.pill },
  check: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginVertical: 5 },
  statTrack: { flex: 1, height: 14, borderRadius: 7, overflow: 'hidden' },
});
