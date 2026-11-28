import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Body, CartoonButton } from '../components/ui';
import { distanceKm, presetBeaches, type Beach } from '../lib/beaches';
import { newId, useApp } from '../lib/store';
import { border, cartoonShadow, colors, fonts, radius } from '../theme';

export default function BeachesScreen() {
  const { beach, customBeaches, selectBeach, addCustomBeach } = useApp();
  const [query, setQuery] = useState('');
  const [here, setHere] = useState<{ lat: number; lon: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const list = useMemo(() => {
    const all = [...customBeaches, ...presetBeaches];
    const q = query.trim().toLowerCase();
    const filtered = q ? all.filter((b) => `${b.name} ${b.region}`.toLowerCase().includes(q)) : all;
    return here ? [...filtered].sort((a, b) => distanceKm(here, a) - distanceKm(here, b)) : filtered;
  }, [customBeaches, query, here]);

  const pick = async (b: Beach) => {
    await selectBeach(b);
    router.back();
  };

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Нужно разрешение', 'Разреши доступ к геопозиции, чтобы найти ближайший пляж.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      setHere(p);
      const b: Beach = {
        id: `here-${newId()}`,
        name: 'Мой пляж',
        region: `${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}`,
        lat: p.lat,
        lon: p.lon,
        emoji: '📍',
        custom: true,
      };
      await addCustomBeach(b);
      await pick(b);
    } catch (e) {
      Alert.alert('Не получилось', e instanceof Error ? e.message : String(e));
    } finally {
      setLocating(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <CartoonButton label="Я сейчас на пляже" emoji="📍" color={colors.coral} loading={locating} onPress={useMyLocation} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Поиск: Белое море, Бали…"
        placeholderTextColor={colors.muted}
        style={styles.search}
        accessibilityLabel="Поиск пляжа"
      />
      {list.map((b) => (
        <Pressable
          key={b.id}
          onPress={() => pick(b)}
          accessibilityRole="button"
          accessibilityLabel={`${b.name}, ${b.region}`}
          style={({ pressed }) => [styles.item, b.id === beach.id && { backgroundColor: colors.sun }, pressed && { transform: [{ translateY: 2 }] }]}
        >
          <Text style={{ fontSize: 34 }}>{b.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{b.name}</Text>
            <Body style={{ fontSize: 14, color: colors.muted }}>
              {b.region}
              {here ? ` · ${Math.round(distanceKm(here, b))} км` : ''}
            </Body>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  search: {
    borderWidth: border,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    paddingHorizontal: 18,
    minHeight: 52,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.ink,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.m,
    borderWidth: border,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    ...cartoonShadow,
  },
  name: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
});
