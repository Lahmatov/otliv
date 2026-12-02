import { useEffect, useRef, useState } from 'react';
import { acquireTilt, tiltAvailable } from '../lib/tilt';
import { Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useI18n } from '../i18n/useI18n';
import { groupInfo, speciesEmoji, type Species } from '../lib/creatures';
import { alpha, radius, rarityColor, rarityColors, spacing, useReducedMotion, useTheme } from '../theme';
import { Txt } from './ui';

interface Props {
  species: Species;
  photoUri?: string | null;
  /** Вырезанный стикер (PNG с прозрачным фоном) — показывается вместо фото. */
  stickerUri?: string | null;
  nickname?: string | null;
  level?: number;
  count?: number;
  size?: 'grid' | 'large';
  locked?: boolean;
}

/**
 * Коллекционная карточка в духе карточных игр: рамка цвета редкости + звёзды + слово
 * (не только цветом), голографический блик от «Редкого» и выше (выключается при «Уменьшить движение»).
 */
export function CollectibleCard({ species, photoUri, stickerUri, nickname, level, count, size = 'grid', locked }: Props) {
  const c = useTheme();
  const { t } = useI18n();
  const g = groupInfo[species.group];
  const frame = locked ? c.tertiaryLabel : rarityColors[species.rarity];
  const large = size === 'large';
  const name = locked ? '???' : nickname || species.name;

  return (
    <View style={[styles.card, { borderColor: frame, backgroundColor: c.card, borderRadius: large ? radius.xl : radius.l, borderWidth: large ? 6 : 4 }]}>
      <View style={[styles.art, { backgroundColor: alpha(locked ? '#8E8E93' : g.color, c.dark ? 0.3 : 0.18), borderRadius: large ? radius.l : radius.m }]}>
        {stickerUri && !locked ? (
          <Image source={{ uri: stickerUri }} style={{ width: '86%', height: '86%' }} resizeMode="contain" accessibilityIgnoresInvertColors />
        ) : photoUri && !locked ? (
          <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
        ) : (
          <Txt style={{ fontSize: large ? 120 : 60, lineHeight: large ? 140 : 72, opacity: locked ? 0.22 : 1 }}>{speciesEmoji(species)}</Txt>
        )}
        {!locked && species.rarity >= 3 ? <HoloSheen /> : null}
        {level != null && !locked ? (
          <View style={[styles.badge, { backgroundColor: c.dark ? 'rgba(8,32,43,0.75)' : 'rgba(255,255,255,0.9)' }]}>
            <Txt variant="caption">{t('album.level', { n: level })}</Txt>
          </View>
        ) : null}
        {count && count > 1 ? (
          <View style={[styles.badge, { right: spacing.s, left: undefined, backgroundColor: c.dark ? 'rgba(8,32,43,0.75)' : 'rgba(255,255,255,0.9)' }]}>
            <Txt variant="caption">×{count}</Txt>
          </View>
        ) : null}
      </View>
      <View style={{ paddingHorizontal: spacing.s, paddingTop: spacing.s, paddingBottom: spacing.xs, gap: 2 }}>
        <Txt variant={large ? 'title1' : 'headline'} numberOfLines={large ? 2 : 1}>
          {name}
        </Txt>
        {locked ? (
          <Txt variant="caption" color={c.secondaryLabel}>
            {t('album.locked')}
          </Txt>
        ) : (
          <>
            <Txt variant="caption" color={c.secondaryLabel} numberOfLines={1}>
              {g.emoji} {t(`group.${species.group}`)}
            </Txt>
            <Txt variant="caption" color={rarityColor(species.rarity, c)} numberOfLines={1}>
              {'★'.repeat(species.rarity)} {t(`rarity.${species.rarity}`)}
            </Txt>
          </>
        )}
      </View>
    </View>
  );
}

/** Диагональный блик, проезжающий по карточке. */
function HoloSheen() {
  const reduced = useReducedMotion();
  const x = useRef(new Animated.Value(0)).current;
  const [tilt, setTilt] = useState<Animated.Value | null>(null);
  useEffect(() => {
    if (reduced) return;
    // Есть датчик — блик следует за наклоном телефона; нет — редкий проезд по таймеру.
    const t = acquireTilt();
    let loop: Animated.CompositeAnimation | null = null;
    const check = setTimeout(() => {
      if (tiltAvailable()) setTilt(t.tilt);
      else {
        loop = Animated.loop(
          Animated.sequence([
            Animated.delay(1800),
            Animated.timing(x, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
            Animated.timing(x, { toValue: 0, duration: 0, useNativeDriver: Platform.OS !== 'web' }),
          ]),
        );
        loop.start();
      }
    }, 300);
    return () => {
      clearTimeout(check);
      loop?.stop();
      t.release();
    };
  }, [reduced, x]);
  if (reduced) return null;
  const translateX = tilt ? tilt.interpolate({ inputRange: [-1, 1], outputRange: [-220, 260] }) : x.interpolate({ inputRange: [0, 1], outputRange: [-220, 260] });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateX }, { rotate: '20deg' }] }]}>
      <Svg width={120} height="140%" style={{ marginTop: -40 }}>
        <Defs>
          <LinearGradient id="holo" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="0.35" stopColor="#A5F3FC" stopOpacity="0.35" />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.6" />
            <Stop offset="0.65" stopColor="#F5D0FE" stopOpacity="0.35" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={120} height="100%" fill="url(#holo)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 6, overflow: 'hidden' },
  art: { aspectRatio: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: { position: 'absolute', top: spacing.s, left: spacing.s, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
});
