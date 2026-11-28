import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CreatureCard } from '../../components/CreatureCard';
import { Body, Card, CartoonButton, Pill } from '../../components/ui';
import { groupInfo, levelFor, type Catch, type CreatureGroup } from '../../lib/creatures';
import { useApp } from '../../lib/store';
import { colors, fonts } from '../../theme';

type Filter = 'all' | CreatureGroup;

export default function CollectionScreen() {
  const { catches } = useApp();
  const [filter, setFilter] = useState<Filter>('all');

  // Одна карточка на вид (последняя находка), счётчик повторов → уровень.
  const species = useMemo(() => {
    const map = new Map<string, { item: Catch; count: number }>();
    for (const c of catches) {
      const cur = map.get(c.speciesKey);
      if (cur) cur.count += 1;
      else map.set(c.speciesKey, { item: c, count: 1 });
    }
    return [...map.values()];
  }, [catches]);

  const visible = filter === 'all' ? species : species.filter((s) => s.item.species.group === filter);
  const groupsPresent = [...new Set(species.map((s) => s.item.species.group))];
  const rareCount = species.filter((s) => s.item.species.rarity >= 4).length;

  if (!catches.length) {
    return (
      <View style={styles.empty}>
        <Text style={{ fontSize: 80 }}>📒</Text>
        <Text style={styles.emptyTitle}>Альбом пока пуст</Text>
        <Body style={{ textAlign: 'center', marginBottom: 16 }}>Иди на отлив и поймай первого морского жителя!</Body>
        <CartoonButton label="Поймать" emoji="📸" onPress={() => router.push('/catch')} />
      </View>
    );
  }

  return (
    <FlatList
      data={visible}
      keyExtractor={(x) => x.item.speciesKey}
      numColumns={2}
      contentContainerStyle={{ padding: 10, paddingBottom: 40 }}
      ListHeaderComponent={
        <View style={{ gap: 12, padding: 6 }}>
          <Card color={colors.sand}>
            <View style={styles.statsRow}>
              <Stat n={species.length} label="видов" />
              <Stat n={catches.length} label="находок" />
              <Stat n={rareCount} label="редких" />
            </View>
          </Card>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip active={filter === 'all'} label="Все" onPress={() => setFilter('all')} color={colors.white} />
            {groupsPresent.map((g) => (
              <Chip key={g} active={filter === g} label={`${groupInfo[g].emoji} ${groupInfo[g].label}`} onPress={() => setFilter(g)} color={groupInfo[g].color} />
            ))}
          </ScrollView>
        </View>
      }
      renderItem={({ item }) => (
        <View style={{ width: '50%' }}>
          <CreatureCard item={item.item} count={item.count} level={levelFor(item.count)} onPress={() => router.push({ pathname: '/creature/[id]', params: { id: item.item.id } })} />
        </View>
      )}
    />
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ fontFamily: fonts.bold, fontSize: 30, color: colors.ink }}>{n}</Text>
      <Text style={{ fontFamily: fonts.medium, fontSize: 14, color: colors.ink }}>{label}</Text>
    </View>
  );
}

function Chip({ active, label, onPress, color }: { active: boolean; label: string; onPress: () => void; color: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={{ opacity: active ? 1 : 0.55 }}>
      <Pill text={label} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 26, color: colors.ink, marginVertical: 8 },
  statsRow: { flexDirection: 'row' },
});
