import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useI18n } from '../i18n/useI18n';
import { groupInfo, localizeSpecies, type Catch } from '../lib/creatures';
import { alpha, radius, rarityColor, spacing, useTheme } from '../theme';
import { Txt } from './ui';

interface Props {
  item: Catch;
  count: number;
  level: number;
  onPress: () => void;
}

/** Карточка вида в сетке альбома. */
export function CreatureCard({ item, count, level, onPress }: Props) {
  const c = useTheme();
  const { t, lang } = useI18n();
  const sp = localizeSpecies(item.species, lang);
  const g = groupInfo[sp.group];
  const stars = '★'.repeat(sp.rarity);
  const name = item.nickname || sp.name;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${t(`rarity.${sp.rarity}`)}, ${t('album.level', { n: level })}`}
      android_ripple={{ color: c.fill }}
      style={({ pressed }) => [styles.card, { backgroundColor: c.card }, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.photo, { backgroundColor: alpha(g.color, c.dark ? 0.28 : 0.16) }]}>
        {item.photoUri ? <Image source={{ uri: item.photoUri }} style={StyleSheet.absoluteFill} /> : <Txt style={{ fontSize: 56, lineHeight: 64 }}>{g.emoji}</Txt>}
        <View style={[styles.level, { backgroundColor: c.dark ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.85)' }]}>
          <Txt variant="caption" style={{ fontWeight: '700' }}>
            {t('album.level', { n: level })}
          </Txt>
        </View>
      </View>
      <View style={{ padding: spacing.m, gap: 2 }}>
        <Txt variant="headline" numberOfLines={1}>
          {name}
        </Txt>
        <Txt variant="footnote" color={c.secondaryLabel} numberOfLines={1}>
          {g.emoji} {t(`group.${sp.group}`)}
          {count > 1 ? ` · ×${count}` : ''}
        </Txt>
        <Txt variant="caption" color={rarityColor(sp.rarity, c)} style={{ fontWeight: '600' }}>
          {stars} {t(`rarity.${sp.rarity}`)}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: radius.l, overflow: 'hidden' },
  photo: { aspectRatio: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  level: { position: 'absolute', top: spacing.s, left: spacing.s, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
});
