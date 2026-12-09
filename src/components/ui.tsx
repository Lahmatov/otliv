import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Children, Fragment, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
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
import Svg, { Path } from 'react-native-svg';
import { cutCorners, ink, radius, spacing, touch, type, useReducedMotion, useTheme, type Palette } from '../theme';
import { buttonTokens, type ButtonVariant } from '../tokens';
import { playSound } from '../lib/sound';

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

/**
 * «Печать чернилами»: контур + плотная тень со смещением вправо-вниз, как у вырезанной и наклеенной бумаги.
 * Тень сделана толстыми правой и нижней границами — одинаково на iOS, Android и в вебе, без размытых теней.
 * (Имя softShadow сохранено для совместимости экранов.)
 */
export function softShadow(c: Palette, offset: number = ink.offset): ViewStyle {
  return { borderColor: c.ink, borderWidth: ink.line, borderRightWidth: offset, borderBottomWidth: offset };
}
export const inked = softShadow;

const PAPER = { light: require('../../assets/textures/paper-light.png'), dark: require('../../assets/textures/paper-dark.png') };

/** Фактура бумаги поверх фона (тайл 256 px, повторяется). */
export function Paper({ style }: { style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Image source={c.dark ? PAPER.dark : PAPER.light} resizeMode="repeat" style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
    </View>
  );
}

/** Экран со скроллом на «бумаге»: учитывает прозрачный заголовок iOS (большой заголовок сворачивается при прокрутке). */
export function Screen({ children, contentStyle, ...rest }: ScrollViewProps & { children: ReactNode; contentStyle?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Paper />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={[{ padding: spacing.l, paddingBottom: spacing.xxl * 3, gap: spacing.xl }, contentStyle]}
        {...rest}
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function Card({ children, style, tape }: { children: ReactNode; style?: StyleProp<ViewStyle>; tape?: boolean }) {
  const c = useTheme();
  return (
    <View style={[{ backgroundColor: c.card, padding: spacing.l }, cutCorners, softShadow(c), style]}>
      {tape ? <Tape style={{ top: -12, alignSelf: 'center' }} /> : null}
      {children}
    </View>
  );
}

/** Полоска малярного скотча с рваными краями — «приклеено в дневник». */
export function Tape({ width = 84, rotate = -4, style }: { width?: number; rotate?: number; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const h = 22;
  // Зубчатые торцы, как у оторванного руками скотча.
  const teeth = (x: number, dir: 1 | -1) => Array.from({ length: 5 }, (_, i) => `L${x + dir * (i % 2 ? 3 : 0)} ${((i + 1) * h) / 5}`).join(' ');
  const d = `M0 0 H${width} ${teeth(width, -1)} H0 ${teeth(0, 1).replace(/L(\S+) (\S+)/g, (_m, x, y) => `L${x} ${h - Number(y)}`)} Z`;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', zIndex: 2, transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <Svg width={width} height={h}>
        <Path d={d} fill={c.tape} />
      </Svg>
    </View>
  );
}

/** Штамп: рамка чернилами, капс, лёгкий наклон и неровная заливка — как резиновая печать. */
export function Stamp({ label, color, rotate = -6, round, style }: { label: string; color?: string; rotate?: number; round?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const col = color ?? c.red;
  return (
    <View
      style={[
        {
          borderWidth: 2,
          borderColor: col,
          borderRadius: round ? 999 : 4,
          paddingHorizontal: round ? 10 : 8,
          paddingVertical: round ? 8 : 2,
          alignSelf: 'flex-start',
          transform: [{ rotate: `${rotate}deg` }],
          opacity: 0.92,
        },
        style,
      ]}
    >
      <Txt variant="caption" color={col} style={{ letterSpacing: 1.2, textTransform: 'uppercase', textAlign: 'center' }}>
        {label}
      </Txt>
    </View>
  );
}

/** Подчёркивание «от руки» под заголовком. */
export function Squiggle({ width = 64, color }: { width?: number; color?: string }) {
  const c = useTheme();
  const seg = width / 4;
  const d = `M2 6 q${seg / 2} -5 ${seg} 0 t${seg} 0 t${seg} 0 t${seg - 4} 0`;
  return (
    <Svg width={width} height={10} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={d} stroke={color ?? c.coral} strokeWidth={3} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** Секция: заголовок антиквой с рукописным подчёркиванием + лист бумаги со строками. */
export function Section({ title, footer, children, inset = spacing.l, icon }: { title?: string; footer?: string; children: ReactNode; inset?: number; icon?: IconName }) {
  const c = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View>
      {title ? (
        <View style={{ marginHorizontal: spacing.xs, marginBottom: spacing.s }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
            {icon ? <Icon name={icon} size={20} /> : null}
            <Txt variant="title3" accessibilityRole="header" style={{ flexShrink: 1 }}>
              {title}
            </Txt>
          </View>
          <Squiggle />
        </View>
      ) : null}
      <View style={[{ backgroundColor: c.card, overflow: 'hidden' }, cutCorners, softShadow(c)]}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {child}
            {i < items.length - 1 ? <View style={{ borderBottomWidth: 1.5, borderStyle: 'dashed', borderColor: c.separator, marginLeft: inset, marginRight: spacing.l }} /> : null}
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
    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(0,0,0,0.55)' }}>
      <Icon name={name} size={18} color="#FFFFFF" />
    </View>
  );
}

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

/** Кнопка «из картона»: заливка, чернильный контур и печатная тень; при нажатии вдавливается на место тени. */
export function Button({ title, onPress, variant = 'filled', icon, loading, disabled, compact, iconOnly, style, accessibilityHint }: ButtonProps) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const f = buttonTokens(c)[variant];
  const outlined = !!f.edge;
  const off = compact ? 3 : 4;
  const height = compact ? touch.min : touch.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        if (variant === 'filled' || variant === 'coral' || variant === 'sun') playSound('tap');
        onPress();
      }}
      hitSlop={compact ? 4 : 0}
      style={[{ opacity: disabled ? 0.45 : 1, flexShrink: 0 }, style]}
    >
      {({ pressed }) => {
        const down = pressed && !reduced;
        return (
          <View
            style={[
              styles.button,
              cutCorners,
              { minHeight: height, paddingHorizontal: iconOnly ? 0 : compact ? spacing.l : spacing.xl, minWidth: iconOnly ? height : undefined, backgroundColor: f.bg },
              outlined
                ? {
                    borderColor: f.edge,
                    borderWidth: ink.line,
                    borderRightWidth: down ? ink.line : off,
                    borderBottomWidth: down ? ink.line : off,
                    transform: [{ translateX: down ? off - ink.line : 0 }, { translateY: down ? off - ink.line : 0 }],
                  }
                : null,
            ]}
          >
            {loading ? (
              <ActivityIndicator color={f.fg} />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
                {icon ? <Icon name={icon} size={compact ? 18 : 22} color={f.fg} /> : null}
                {iconOnly ? null : (
                  <Txt variant={compact ? 'label' : 'headline'} color={f.fg} style={compact ? null : { fontSize: 19 }}>
                    {title}
                  </Txt>
                )}
              </View>
            )}
          </View>
        );
      }}
    </Pressable>
  );
}

export function Chip({ label, color, selected, onPress }: { label: string; color?: string; selected?: boolean; onPress?: () => void }) {
  const c = useTheme();
  const bg = selected ? c.label : color ?? c.card;
  const fg = selected ? c.bg : c.label;
  const inner = (
    <View style={[styles.chip, { backgroundColor: bg, borderColor: c.ink, borderWidth: 1.5, borderRightWidth: selected ? 1.5 : 3, borderBottomWidth: selected ? 1.5 : 3 }]}>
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
      <View style={[styles.statTrack, { backgroundColor: c.card, borderColor: c.ink }]}>
        <View style={{ height: '100%', width: `${Math.max(4, value)}%`, backgroundColor: color, borderRightWidth: 1.5, borderColor: c.ink }} />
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
          <View style={[{ width: 80, height: 80, borderRadius: 40, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }, softShadow(c, 3)]}>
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
  button: { alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: radius.s },
  check: { width: 24, height: 24, borderRadius: 4, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-4deg' }] },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginVertical: 5 },
  statTrack: { flex: 1, height: 14, borderRadius: 3, borderWidth: 1.5, overflow: 'hidden' },
});
