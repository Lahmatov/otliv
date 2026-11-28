import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { CreatureCard } from '../../../components/CreatureCard';
import { Button, Card, Chip, EmptyState, Txt } from '../../../components/ui';
import { useI18n } from '../../../i18n/useI18n';
import { groupInfo, levelFor, type Catch, type CreatureGroup } from '../../../lib/creatures';
import { useApp } from '../../../lib/store';
import { spacing, useTheme } from '../../../theme';

type Filter = 'all' | CreatureGroup;

export default function AlbumScreen() {
  const c = useTheme();
  const { t } = useI18n();
  const { catches } = useApp();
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

  const visible = filter === 'all' ? species : species.filter((s) => s.item.species.group === filter);
  const groupsPresent = [...new Set(species.map((s) => s.item.species.group))];
  const rareCount = species.filter((s) => s.item.species.rarity >= 4).length;

  if (!catches.length) {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <EmptyState
          icon={{ ios: 'square.grid.2x2', android: 'grid_view' }}
          title={t('album.empty.title')}
          body={t('album.empty.body')}
          action={<Button title={t('album.empty.cta')} icon={{ ios: 'camera.fill', android: 'photo_camera' }} onPress={() => router.navigate('/catch')} style={{ marginTop: spacing.s }} />}
        />
      </ScrollView>
    );
  }

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.bg }}
      data={visible}
      keyExtractor={(x) => x.item.speciesKey}
      numColumns={2}
      columnWrapperStyle={{ gap: spacing.m }}
      contentContainerStyle={{ padding: spacing.l, gap: spacing.m, paddingBottom: spacing.xxl * 2 }}
      ListHeaderComponent={
        <View style={{ gap: spacing.l, marginBottom: spacing.s }}>
          <Card style={{ flexDirection: 'row' }}>
            <Stat n={species.length} label={t('album.species')} />
            <Stat n={catches.length} label={t('album.finds')} />
            <Stat n={rareCount} label={t('album.rare')} />
          </Card>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.s }}>
            <Chip label={t('album.all')} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {groupsPresent.map((g) => (
              <Chip key={g} label={`${groupInfo[g].emoji} ${t(`group.${g}`)}`} selected={filter === g} onPress={() => setFilter(g)} />
            ))}
          </ScrollView>
        </View>
      }
      renderItem={({ item, index }) => (
        <View style={{ flex: 1, maxWidth: visible.length % 2 === 1 && index === visible.length - 1 ? '48.5%' : undefined }}>
          <CreatureCard item={item.item} count={item.count} level={levelFor(item.count)} onPress={() => router.push({ pathname: '/album/[id]', params: { id: item.item.id } })} />
        </View>
      )}
    />
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Txt variant="title1" style={{ fontVariant: ['tabular-nums'] }}>
        {n}
      </Txt>
      <Txt variant="footnote" color={c.secondaryLabel}>
        {label}
      </Txt>
    </View>
  );
}
