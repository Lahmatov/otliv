import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useI18n } from '../i18n/useI18n';
import { radius, rarityColors, spacing, useReducedMotion, useTheme, type Rarity } from '../theme';
import { playReveal } from '../lib/sound';
import { Mascot } from './Mascot';
import { Txt } from './ui';

const native = Platform.OS !== 'web';

/**
 * Шкала уверенности как в Seek: 7 точек заполняются, пока ИИ думает,
 * и окончательно — по уверенности ответа. Делает догадки честными.
 */
export function ConfidenceMeter({ busy, confidence }: { busy: boolean; confidence?: number | null }) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const [filled, setFilled] = useState(0);
  useEffect(() => {
    if (!busy) {
      setFilled(confidence != null ? Math.max(1, Math.round(confidence * 7)) : 0);
      return;
    }
    setFilled(1);
    const id = setInterval(() => setFilled((f) => (f >= 6 ? (reduced ? 6 : 2) : f + 1)), 650);
    return () => clearInterval(id);
  }, [busy, confidence, reduced]);
  return (
    <View style={{ flexDirection: 'row', gap: spacing.s, justifyContent: 'center' }} accessible accessibilityLabel={`${filled} / 7`}>
      {Array.from({ length: 7 }, (_, i) => (
        <View key={i} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: i < filled ? c.tint : c.fill, borderWidth: 2, borderColor: i < filled ? c.tint : c.separator }} />
      ))}
    </View>
  );
}

/**
 * Ритуал открытия карточки: рубашка → переворот 500 мс → вспышка по редкости.
 * Можно пропустить нажатием; при «Уменьшить движение» карточка сразу открыта.
 */
export function CardReveal({ rarity, children }: { rarity: Rarity; children: ReactNode }) {
  const c = useTheme();
  const { t } = useI18n();
  const reduced = useReducedMotion();
  const flip = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(reduced);

  const reveal = () => {
    if (open) return;
    setOpen(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    playReveal(rarity);
    Animated.timing(flip, { toValue: 1, duration: 500, easing: Easing.out(Easing.back(1.2)), useNativeDriver: native }).start(() => {
      Animated.timing(burst, { toValue: 1, duration: 500 + rarity * 250, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
    });
  };

  useEffect(() => {
    if (reduced) return;
    const id = setTimeout(reveal, 900);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const backRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const color = rarityColors[rarity];
  const particles = 6 + rarity * 3;

  return (
    <Pressable onPress={reveal} accessibilityRole="button" accessibilityLabel={open ? undefined : t('catch.reveal.tap')} disabled={open}>
      <View>
        {!reduced ? (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }) }]}>
            <Animated.View style={{ transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.6] }) }] }}>
              <Svg width={360} height={360} viewBox="-180 -180 360 360">
                {Array.from({ length: particles }, (_, i) => {
                  const a = (i / particles) * Math.PI * 2;
                  const r = 120 + (i % 3) * 25;
                  return <Circle key={i} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={6 + (i % 3) * 2} fill={i % 2 ? color : '#FFC93C'} />;
                })}
              </Svg>
            </Animated.View>
          </Animated.View>
        ) : null}
        <Animated.View style={{ backfaceVisibility: 'hidden', transform: [{ perspective: 1000 }, { rotateY: frontRotate }] }}>{children}</Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.back,
            { backgroundColor: c.tint, borderColor: c.ink, borderRightWidth: 6, borderBottomWidth: 6, backfaceVisibility: 'hidden', transform: [{ perspective: 1000 }, { rotateY: backRotate }] },
          ]}
        >
          <Mascot mood="curious" size={140} />
          <Txt variant="headline" color={c.onTint} style={{ textAlign: 'center', marginTop: spacing.m }}>
            {t('catch.reveal.tap')}
          </Txt>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { borderRadius: radius.l, borderWidth: 2, alignItems: 'center', justifyContent: 'center', padding: spacing.l },
});
