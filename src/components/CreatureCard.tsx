import { Image } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { groupInfo, type Catch } from '../lib/creatures';
import { border, cartoonShadow, colors, fonts, radius, rarityInfo } from '../theme';

interface Props {
  item: Catch;
  count: number;
  level: number;
  onPress: () => void;
}

/** Маленькая коллекционная карточка для сетки «Морского альбома». */
export function CreatureCard({ item, count, level, onPress }: Props) {
  const g = groupInfo[item.species.group];
  const r = rarityInfo[item.species.rarity];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.nickname || item.species.nameRu}, ${r.label}, уровень ${level}`}
      style={({ pressed }) => [styles.card, { backgroundColor: g.color }, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <View style={styles.header}>
        <Text style={styles.level}>Ур. {level}</Text>
        <Text style={styles.stars}>{r.stars}</Text>
      </View>
      <View style={[styles.photoWrap, { borderColor: r.color }]}>
        {item.photoUri ? (
          <Image source={{ uri: item.photoUri }} style={styles.photo} />
        ) : (
          <Text style={styles.emoji}>{g.emoji}</Text>
        )}
      </View>
      <Text style={styles.name} numberOfLines={2}>
        {item.nickname || item.species.nameRu}
      </Text>
      <Text style={styles.meta}>
        {g.emoji} {g.label}
        {count > 1 ? ` · ×${count}` : ''}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    margin: 6,
    padding: 10,
    borderRadius: radius.m,
    borderWidth: border,
    borderColor: colors.ink,
    ...cartoonShadow,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  level: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  stars: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  photoWrap: {
    aspectRatio: 1,
    borderRadius: radius.s,
    borderWidth: 4,
    backgroundColor: colors.white,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: '100%', height: '100%' },
  emoji: { fontSize: 54 },
  name: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, marginTop: 8 },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
});
