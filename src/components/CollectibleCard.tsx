import { useEffect, useState } from 'react';
import { acquireTilt, tiltAvailable } from '../lib/tilt';
import { Animated, Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Polygon, Text as SvgText } from 'react-native-svg';
import { useI18n } from '../i18n/useI18n';
import { groupInfo, speciesEmoji, type Species } from '../lib/creatures';
import { alpha, cutCorners, radius, rarityColor, rarityColors, spacing, type, useReducedMotion, useTheme } from '../theme';
import { softShadow, Stamp, Tape, Txt } from './ui';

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
 * Коллекционная карточка — «этикетка из полевого дневника»: лист бумаги с чернильным контуром,
 * фото в рамке на скотче, имя антиквой, латынь от руки, редкость — штампом (звёзды + слово, не только цвет).
 * Редкие (★4–5) получают «тиснёный» кружок-печать; при наклоне телефона по нему пробегает блик.
 */
export function CollectibleCard({ species, photoUri, stickerUri, nickname, level, count, size = 'grid', locked }: Props) {
  const c = useTheme();
  const { t } = useI18n();
  const g = groupInfo[species.group];
  const large = size === 'large';
  const name = locked ? '???' : nickname || species.name;
  const tilt = (species.latin.length % 5) - 2; // у каждой карточки свой лёгкий наклон фото — как вклеенные руками
  const stampColor = rarityColor(species.rarity, c);

  return (
    <View
      style={[
        styles.card,
        cutCorners,
        { backgroundColor: c.card, padding: large ? 12 : 7 },
        locked ? { borderColor: c.tertiaryLabel, borderWidth: 2, borderStyle: 'dashed' } : softShadow(c, large ? 5 : 4),
      ]}
    >
      <View
        style={[
          styles.art,
          {
            backgroundColor: alpha(locked ? '#9A8F80' : g.color, c.dark ? 0.22 : 0.16),
            borderColor: locked ? 'transparent' : c.ink,
            borderWidth: locked ? 0 : 1.5,
            transform: [{ rotate: `${locked ? 0 : tilt * 0.6}deg` }],
          },
        ]}
      >
        {stickerUri && !locked ? (
          <Image source={{ uri: stickerUri }} style={{ width: '86%', height: '86%' }} resizeMode="contain" accessibilityIgnoresInvertColors />
        ) : photoUri && !locked ? (
          <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
        ) : (
          <Txt style={{ fontSize: large ? 120 : 60, lineHeight: large ? 140 : 72, opacity: locked ? 0.18 : 1 }}>{speciesEmoji(species)}</Txt>
        )}
        {level != null && !locked ? (
          <View style={[styles.badge, { backgroundColor: c.card, borderColor: c.ink }]}>
            <Txt variant="caption">{t('album.level', { n: level })}</Txt>
          </View>
        ) : null}
        {count && count > 1 ? (
          <View style={[styles.badge, { right: spacing.s, left: undefined, backgroundColor: c.card, borderColor: c.ink }]}>
            <Txt variant="caption">×{count}</Txt>
          </View>
        ) : null}
      </View>
      {!locked ? <Tape width={large ? 90 : 52} rotate={tilt * 2 - 3} style={{ top: large ? 2 : 0, left: large ? 24 : 10 }} /> : null}
      {!locked && species.rarity >= 4 ? <FoilSeal rarity={species.rarity} size={large ? 64 : 40} /> : null}
      <View style={{ paddingHorizontal: 4, paddingTop: large ? spacing.m : spacing.s, gap: 2 }}>
        <Txt variant={large ? 'title1' : 'headline'} numberOfLines={large ? 2 : 1} style={large ? null : { fontFamily: type.title3.fontFamily, fontSize: 19 }}>
          {name}
        </Txt>
        {locked ? (
          <Txt variant="hand" color={c.secondaryLabel} style={{ fontSize: 18 }}>
            {t('album.locked')}
          </Txt>
        ) : (
          <>
            {species.latin ? (
              <Txt variant="hand" color={c.secondaryLabel} numberOfLines={1} style={{ fontSize: large ? 24 : 18, lineHeight: large ? 28 : 21 }}>
                {species.latin}
              </Txt>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, gap: 4 }}>
              <Txt variant="caption" color={c.secondaryLabel} numberOfLines={1} style={{ flexShrink: 1 }} accessibilityLabel={t(`group.${species.group}`)}>
                {g.emoji}
                {large ? ` ${t(`group.${species.group}`)}` : ''}
              </Txt>
              <View accessible accessibilityLabel={t(`rarity.${species.rarity}`)}>
                <Stamp label={`${'★'.repeat(species.rarity)}${large ? ` ${t(`rarity.${species.rarity}`)}` : ''}`} color={stampColor} rotate={-5} />
              </View>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

/** «Тиснёная» печать редкой находки: зубчатый кружок цвета редкости; при наклоне по нему пробегает блик. */
function FoilSeal({ rarity, size }: { rarity: 4 | 5 | number; size: number }) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const [tilt, setTilt] = useState<Animated.Value | null>(null);
  useEffect(() => {
    if (reduced) return;
    const t = acquireTilt();
    const check = setTimeout(() => tiltAvailable() && setTilt(t.tilt), 300);
    return () => {
      clearTimeout(check);
      t.release();
    };
  }, [reduced]);
  const col = rarityColors[rarity as 4 | 5];
  const r = size / 2;
  const teeth = 18;
  const pts = Array.from({ length: teeth * 2 }, (_, i) => {
    const a = (Math.PI * i) / teeth;
    const rr = i % 2 ? r - 3 : r;
    return `${r + rr * Math.cos(a)},${r + rr * Math.sin(a)}`;
  }).join(' ');
  const shine = tilt ? tilt.interpolate({ inputRange: [-1, 1], outputRange: [-size, size] }) : null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -6, right: -6, width: size, height: size, transform: [{ rotate: '12deg' }], overflow: 'hidden', borderRadius: r }}>
      <Svg width={size} height={size}>
        <Polygon points={pts} fill={col} stroke={c.ink} strokeWidth={1.5} />
        <Circle cx={r} cy={r} r={r - 8} fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.5} strokeDasharray="3 3" />
        <SvgText x={r} y={r + size * 0.13} fontSize={size * 0.38} fontWeight="900" fill="#FFFFFF" textAnchor="middle">
          ★
        </SvgText>
      </Svg>
      {shine ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: shine }, { rotate: '25deg' }] }]}>
          <View style={{ width: size * 0.25, height: size * 2, marginTop: -size / 2, alignSelf: 'center', backgroundColor: 'rgba(255,255,255,0.45)' }} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {},
  art: { aspectRatio: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 3 },
  badge: { position: 'absolute', bottom: spacing.s, left: spacing.s, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.s, borderWidth: 1.5 },
});
