import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Body, Card, CartoonButton, Pill, Title } from '../../components/ui';
import { identifyCreature, type IdentifyOutput } from '../../lib/claude';
import { groupInfo, starterDex, type Species } from '../../lib/creatures';
import { newId, persistPhoto, useApp } from '../../lib/store';
import { border, colors, fonts, radius, rarityInfo } from '../../theme';

interface Shot {
  uri: string; // уменьшенная копия во временной папке
  base64: string;
}

/** Уменьшаем фото до 1280px: быстрее отправка и меньше токенов. */
async function prepare(uri: string): Promise<Shot> {
  const ref = await ImageManipulator.manipulate(uri).resize({ width: 1280 }).renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  if (!out.base64) throw new Error('Не удалось прочитать фото');
  return { uri: out.uri, base64: out.base64 };
}

async function quietLocation(): Promise<{ lat: number; lon: number } | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    return pos ? { lat: pos.coords.latitude, lon: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

export default function CatchScreen() {
  const { apiKey, beach, catches, addCatch } = useApp();
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<IdentifyOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);

  const reset = () => {
    setShot(null);
    setResult(null);
    setError(null);
    setManual(false);
  };

  const identify = async (s: Shot) => {
    if (!apiKey) {
      setManual(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const loc = await quietLocation();
      setResult(await identifyCreature({ apiKey, base64Jpeg: s.base64, beachName: beach.name, lat: loc?.lat ?? beach.lat, lon: loc?.lon ?? beach.lon }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const take = async (fromCamera: boolean) => {
    reset();
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Нужна камера', 'Разреши доступ к камере, чтобы ловить морских жителей.');
          return;
        }
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
      const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets[0]) return;
      setBusy(true);
      const s = await prepare(res.assets[0].uri);
      setShot(s);
      setBusy(false);
      await identify(s);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const save = async (species: Species, by: 'claude' | 'manual', confidence: number | null) => {
    const id = newId();
    const loc = await quietLocation();
    const photoUri = shot ? persistPhoto(shot.uri, id) : null;
    await addCatch({
      id,
      speciesKey: species.key,
      species,
      photoUri,
      caughtAt: new Date().toISOString(),
      beachName: beach.name,
      lat: loc?.lat ?? null,
      lon: loc?.lon ?? null,
      nickname: null,
      identifiedBy: by,
      confidence,
    });
    reset();
    router.push({ pathname: '/creature/[id]', params: { id, fresh: '1' } });
  };

  const isNew = (key: string) => !catches.some((c) => c.speciesKey === key);

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      {!shot ? (
        <Card color={colors.sand} style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 72 }}>🦀🐚⭐</Text>
          <Title style={{ textAlign: 'center' }}>Кого поймаем?</Title>
          <Body style={{ textAlign: 'center', marginVertical: 8 }}>
            Сфотографируй находку крупно и при хорошем свете. Потом отпусти её обратно в воду — в альбоме останется карточка!
          </Body>
          <CartoonButton label="Сфотографировать" emoji="📸" onPress={() => take(true)} loading={busy} style={{ alignSelf: 'stretch', marginTop: 8 }} />
          <CartoonButton label="Из галереи" emoji="🖼️" color={colors.white} onPress={() => take(false)} disabled={busy} style={{ alignSelf: 'stretch', marginTop: 12 }} />
          {!apiKey ? (
            <Body style={{ fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 12 }}>
              🔑 Добавь свой ключ Claude в настройках — тогда приложение само узнает, кто на фото.
            </Body>
          ) : null}
        </Card>
      ) : (
        <Card>
          <Image source={{ uri: shot.uri }} style={styles.preview} />
        </Card>
      )}

      {busy && shot ? (
        <Card color={colors.skyLight} style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 48 }}>🔍</Text>
          <Body>Морской профессор рассматривает находку…</Body>
        </Card>
      ) : null}

      {error ? (
        <Card color="#FFD6D1">
          <Body>😿 {error}</Body>
          <View style={styles.row}>
            {shot ? <CartoonButton label="Ещё раз" emoji="🔄" small onPress={() => identify(shot)} /> : null}
            {shot ? <CartoonButton label="Выбрать сам" small color={colors.white} onPress={() => setManual(true)} /> : null}
          </View>
        </Card>
      ) : null}

      {result ? (
        <Card color={groupInfo[result.species.group].color}>
          {isNew(result.species.key) ? <Pill text="✨ Новый вид!" color={colors.sun} /> : <Pill text="Уже есть в альбоме — уровень вырастет" color={colors.white} />}
          <Title style={{ marginTop: 8 }}>
            {groupInfo[result.species.group].emoji} {result.species.nameRu}
          </Title>
          <Body style={{ fontStyle: 'italic' }}>{result.species.latin}</Body>
          <Body style={{ marginTop: 8 }}>💬 «{result.greeting}»</Body>
          <View style={[styles.row, { marginTop: 8 }]}>
            <Pill text={rarityInfo[result.species.rarity].label} color={rarityInfo[result.species.rarity].color} />
            <Pill text={`Уверенность ${Math.round(result.confidence * 100)}%`} color={colors.white} />
          </View>
          {!result.isSeaCreature ? <Body style={{ marginTop: 8 }}>🤔 Похоже, это не морской житель. Сохранить всё равно?</Body> : null}
          <Body style={{ marginTop: 8 }}>⚠️ {result.species.safety}</Body>
          <CartoonButton label="В альбом!" emoji="🎉" onPress={() => save(result.species, 'claude', result.confidence)} style={{ marginTop: 14 }} />
          <View style={[styles.row, { marginTop: 10 }]}>
            <CartoonButton label="Не то — выберу сам" small color={colors.white} onPress={() => setManual(true)} />
            <CartoonButton label="Заново" small color={colors.white} onPress={reset} />
          </View>
        </Card>
      ) : null}

      {manual && shot ? (
        <Card>
          <Title style={{ fontSize: 22 }}>Кто это?</Title>
          <Body style={{ marginBottom: 8 }}>Выбери из справочника:</Body>
          <View style={styles.grid}>
            {starterDex.map((sp) => (
              <Pressable
                key={sp.key}
                onPress={() => save(sp, 'manual', null)}
                accessibilityRole="button"
                accessibilityLabel={sp.nameRu}
                style={({ pressed }) => [styles.dexItem, { backgroundColor: groupInfo[sp.group].color }, pressed && { opacity: 0.7 }]}
              >
                <Text style={{ fontSize: 30 }}>{groupInfo[sp.group].emoji}</Text>
                <Text style={styles.dexName} numberOfLines={2}>
                  {sp.nameRu}
                </Text>
              </Pressable>
            ))}
          </View>
          <CartoonButton label="Отмена" small color={colors.white} onPress={reset} style={{ marginTop: 10 }} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 16, paddingBottom: 40 },
  preview: { width: '100%', aspectRatio: 1, borderRadius: radius.m },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dexItem: {
    width: '31%',
    alignItems: 'center',
    padding: 8,
    borderRadius: radius.s,
    borderWidth: border - 1,
    borderColor: colors.ink,
  },
  dexName: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink, textAlign: 'center' },
});
