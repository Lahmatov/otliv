import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { CollectibleCard } from '../../../components/CollectibleCard';
import { Mascot } from '../../../components/Mascot';
import { Button, Chip, EmptyState, Screen, Tape, Txt, softShadow } from '../../../components/ui';
import { useI18n } from '../../../i18n/useI18n';
import { ALL_HABITATS, dex, dexKey, habitatInfo, levelFor, localizeSpecies, speciesFromDex, speciesHabitat, type Catch, type Habitat } from '../../../lib/creatures';
import { useApp } from '../../../lib/store';
import { useNeedsAccount } from '../../../lib/useAi';
import { AccountRequired } from '../../../components/AccountRequired';
import { spacing, useTheme } from '../../../theme';

type Filter = 'all' | Habitat;
const LOCKED_PREVIEW = 18;

export default function AlbumScreen() {
  const c = useTheme();
  const { t, lang } = useI18n();
  const { catches } = useApp();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<Filter>('all');

  // Одна карточка на вид (последняя находка), счётчик повторов → уровень.
  const species = useMemo(() => {
    const map = new Map<string, { item: Catch; count: number }>();
    for (const x of catches) {
      const cur = map.get(x.speciesKey);
      if (cur) cur.count += 1;
      else map.set(x.speciesKey, { item: x, count: 1 });
    }
    return [...map.values()];
  }, [catches]);

  const found = new Set(species.map((s) => s.item.speciesKey));
  const collectedDex = dex.filter((e) => found.has(dexKey(e.latin))).length;
  const match = (h: Habitat, extra?: Habitat[]) => filter === 'all' || filter === h || !!extra?.includes(filter);
  const visible = species.filter((s) => match(speciesHabitat(localizeSpecies(s.item.species, lang))));
  const lockedAll = dex
    .filter((e) => !found.has(dexKey(e.latin)) && match(e.habitat, e.habitats))
    .sort((a, b) => Number(!!b.inPortugal) - Number(!!a.inPortugal) || a.rarity - b.rarity);
  const visibleLocked = lockedAll.slice(0, LOCKED_PREVIEW).map((e) => speciesFromDex(e, lang));
  const colW = (Math.min(width, 700) - spacing.l * 2 - spacing.m) / 2;
  const lockW = (Math.min(width, 700) - spacing.l * 2 - spacing.m * 2) / 3;
  const progress = collectedDex / Math.max(1, dex.length);
  const needsAccount = useNeedsAccount();

  if (needsAccount) return <AccountRequired />;

  return (
    <Screen>
      <View style={[styles.header, { backgroundColor: c.heroAlbum }, softShadow(c, 5)]}>
        <Tape width={88} rotate={5} style={{ top: -11, right: 28 }} />
        <Mascot mood={catches.length ? 'happy' : 'idle'} size={96} growth={progress} />
        <View style={{ flex: 1, gap: spacing.s }}>
          <Txt variant="title2">{t('album.progress', { n: collectedDex, total: dex.length })}</Txt>
          <View style={[styles.bar, { backgroundColor: c.card, borderColor: c.ink }]}>
            <View style={{ height: '100%', width: `${Math.max(3, progress * 100)}%`, backgroundColor: c.purple, borderRightWidth: 1.5, borderColor: c.ink }} />
          </View>
          <Txt variant="footnote" color={c.secondaryLabel}>
            {t('album.finds')}: {catches.length} · {t('album.rare')}: {species.filter((s) => s.item.species.rarity >= 4).length}
          </Txt>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.s }}>
        <Chip label={`🌍 ${t('album.allPlaces')}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
        {ALL_HABITATS.map((h) => (
          <Chip key={h} label={`${habitatInfo[h].emoji} ${t(`habitat.${h}`)}`} selected={filter === h} onPress={() => setFilter(h)} />
        ))}
      </ScrollView>

      {!catches.length ? (
        <EmptyState
          icon={{ ios: 'square.grid.2x2', android: 'grid_view' }}
          title={t('album.empty.title')}
          body={t('album.empty.body')}
          action={<Button title={t('album.empty.cta')} variant="coral" icon={{ ios: 'camera.fill', android: 'photo_camera' }} onPress={() => router.navigate('/catch')} style={{ marginTop: spacing.s, alignSelf: 'stretch' }} />}
        />
      ) : (
        <View style={styles.grid}>
          {visible.map(({ item, count }) => (
            <Pressable
              key={item.speciesKey}
              onPress={() => router.push({ pathname: '/album/[id]', params: { id: item.id } })}
              accessibilityRole="button"
              accessibilityLabel={item.nickname || localizeSpecies(item.species, lang).name}
              style={({ pressed }) => [{ width: colW }, pressed && { transform: [{ scale: 0.97 }] }]}
            >
              <CollectibleCard species={localizeSpecies(item.species, lang)} photoUri={item.photoUri} stickerUri={item.stickerUri} nickname={item.nickname} level={levelFor(count)} count={count} />
            </Pressable>
          ))}
        </View>
      )}

      {visibleLocked.length ? (
        <View style={{ gap: spacing.m }}>
          <Txt variant="title3">{filter === 'all' ? t('album.toFind') : t('album.toFind.habitat', { place: t(`habitat.${filter}`) })}</Txt>
          <View style={styles.grid}>
            {visibleLocked.map((sp) => (
              <View key={sp.key} style={{ width: lockW }}>
                <CollectibleCard species={sp} locked />
              </View>
            ))}
          </View>
          {lockedAll.length > LOCKED_PREVIEW ? (
            <Txt variant="callout" color={c.secondaryLabel} style={{ textAlign: 'center' }}>
              {t('album.more', { n: lockedAll.length - LOCKED_PREVIEW })}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, padding: spacing.l, borderTopLeftRadius: 10, borderTopRightRadius: 18, borderBottomRightRadius: 8, borderBottomLeftRadius: 20 },
  bar: { height: 16, borderRadius: 4, borderWidth: 1.5, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m },
});
