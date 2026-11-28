import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, EmptyState, Icon, Screen, Section, Txt } from '../../../components/ui';
import { useI18n } from '../../../i18n/useI18n';
import { beachText } from '../../../lib/beaches';
import { ClaudeError, identifyCreature, type IdentifyOutput } from '../../../lib/claude';
import { groupInfo, localizeSpecies, starterDex, type Species } from '../../../lib/creatures';
import { newId, persistPhoto, useApp } from '../../../lib/store';
import { alpha, radius, rarityColor, spacing, useTheme } from '../../../theme';

interface Shot {
  uri: string; // уменьшенная копия во временной папке
  base64: string;
}

/** Уменьшаем фото до 1280px и перекодируем в JPEG: быстрее отправка, меньше токенов, без EXIF/GPS. */
async function prepare(uri: string): Promise<Shot | null> {
  const ref = await ImageManipulator.manipulate(uri).resize({ width: 1280 }).renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  return out.base64 ? { uri: out.uri, base64: out.base64 } : null;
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
  const c = useTheme();
  const { t, lang } = useI18n();
  const { apiKey, beach, catches, addCatch } = useApp();
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<IdentifyOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const beachName = beachText(beach, lang, t('beaches.my')).name;

  const reset = () => {
    setShot(null);
    setResult(null);
    setError(null);
    setManual(false);
  };

  const errorText = (e: unknown) => {
    if (e instanceof ClaudeError) return t(`claude.${e.code}`, { s: e.status ?? '?' });
    return t('claude.server', { s: '?' });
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
      setResult(await identifyCreature({ apiKey, lang, base64Jpeg: s.base64, beachName, lat: loc?.lat ?? beach.lat, lon: loc?.lon ?? beach.lon }));
    } catch (e) {
      setError(errorText(e));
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
          Alert.alert(t('catch.perm.title'), t('catch.perm.body'));
          return;
        }
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
      const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets[0]) return;
      setBusy(true);
      const s = await prepare(res.assets[0].uri);
      setBusy(false);
      if (!s) {
        setError(t('catch.readFail'));
        return;
      }
      setShot(s);
      await identify(s);
    } catch {
      setBusy(false);
      setError(t('catch.readFail'));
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
      beachName,
      lat: loc?.lat ?? null,
      lon: loc?.lon ?? null,
      nickname: null,
      identifiedBy: by,
      confidence,
    });
    reset();
    router.navigate({ pathname: '/album/[id]', params: { id, fresh: '1' } });
  };

  const isNew = (key: string) => !catches.some((x) => x.speciesKey === key);

  return (
    <Screen>
      {!shot ? (
        <Card style={{ paddingVertical: spacing.xl }}>
          <EmptyState
            icon={{ ios: 'camera.viewfinder', android: 'photo_camera' }}
            title={t('catch.hero.title')}
            body={t('catch.hero.body')}
            action={
              <View style={{ alignSelf: 'stretch', gap: spacing.m, marginTop: spacing.s }}>
                <Button title={t('catch.camera')} icon={{ ios: 'camera.fill', android: 'photo_camera' }} onPress={() => take(true)} loading={busy} />
                <Button title={t('catch.library')} icon={{ ios: 'photo.on.rectangle', android: 'image' }} variant="tinted" onPress={() => take(false)} disabled={busy} />
              </View>
            }
          />
          {!apiKey ? (
            <View style={[styles.hint, { backgroundColor: c.cardInset }]}>
              <Icon name={{ ios: 'key.fill', android: 'key' }} size={18} color={c.secondaryLabel} />
              <Txt variant="footnote" color={c.secondaryLabel} style={{ flex: 1 }}>
                {t('catch.noKey')}
              </Txt>
            </View>
          ) : null}
        </Card>
      ) : (
        <Image source={{ uri: shot.uri }} style={styles.preview} accessibilityIgnoresInvertColors />
      )}

      {busy && shot ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.m }}>
          <ActivityIndicator />
          <Txt>{t('catch.analyzing')}</Txt>
        </Card>
      ) : null}

      {error ? (
        <Card style={{ gap: spacing.m }}>
          <View style={{ flexDirection: 'row', gap: spacing.m, alignItems: 'center' }}>
            <Icon name={{ ios: 'exclamationmark.triangle.fill', android: 'error' }} color={c.orange} />
            <Txt style={{ flex: 1 }}>{error}</Txt>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' }}>
            {shot ? <Button title={t('common.retry')} compact onPress={() => identify(shot)} /> : null}
            {shot ? <Button title={t('catch.wrong')} variant="tinted" compact onPress={() => setManual(true)} /> : null}
          </View>
        </Card>
      ) : null}

      {result ? (
        <Card style={{ gap: spacing.m }}>
          <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' }}>
            <Chip label={isNew(result.species.key) ? `✨ ${t('catch.new')}` : t('catch.already')} color={isNew(result.species.key) ? alpha(c.yellow, 0.35) : undefined} />
            <Chip label={t('catch.confidence', { p: Math.round(result.confidence * 100) })} />
          </View>
          <View>
            <Txt variant="title2">
              {groupInfo[result.species.group].emoji} {result.species.name}
            </Txt>
            <Txt variant="subheadline" color={c.secondaryLabel} style={{ fontStyle: 'italic' }}>
              {result.species.latin}
            </Txt>
            <Txt variant="footnote" color={rarityColor(result.species.rarity, c)} style={{ fontWeight: '600', marginTop: 2 }}>
              {'★'.repeat(result.species.rarity)} {t(`rarity.${result.species.rarity}`)} · {t(`group.${result.species.group}`)}
            </Txt>
          </View>
          <Txt>«{result.greeting}»</Txt>
          {!result.isSeaCreature ? <Txt color={c.orange}>{t('catch.notCreature')}</Txt> : null}
          <View style={[styles.hint, { backgroundColor: alpha(c.orange, 0.12), marginTop: 0 }]}>
            <Icon name={{ ios: 'hand.raised.fill', android: 'back_hand' }} size={18} color={c.orange} />
            <Txt variant="subheadline" style={{ flex: 1 }}>
              {result.species.safety}
            </Txt>
          </View>
          <Button title={t('catch.add')} icon={{ ios: 'plus', android: 'add' }} onPress={() => save(result.species, 'claude', result.confidence)} />
          <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Button title={t('catch.wrong')} variant="plain" compact onPress={() => setManual(true)} />
            <Button title={t('catch.retake')} variant="plain" compact onPress={reset} />
          </View>
        </Card>
      ) : null}

      {manual && shot ? (
        <Section title={t('catch.pick.title')} footer={t('catch.pick.body')}>
          <View style={styles.grid}>
            {starterDex.map((raw) => {
              const sp = localizeSpecies(raw, lang);
              const g = groupInfo[sp.group];
              return (
                <Pressable
                  key={sp.key}
                  onPress={() => save(sp, 'manual', null)}
                  accessibilityRole="button"
                  accessibilityLabel={sp.name}
                  android_ripple={{ color: c.fill }}
                  style={({ pressed }) => [styles.dexItem, { backgroundColor: alpha(g.color, c.dark ? 0.25 : 0.14) }, pressed && { opacity: 0.7 }]}
                >
                  <Txt style={{ fontSize: 30, lineHeight: 36 }}>{g.emoji}</Txt>
                  <Txt variant="footnote" style={{ textAlign: 'center', fontWeight: '600' }} numberOfLines={2}>
                    {sp.name}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </Section>
      ) : null}
      {manual && shot ? <Button title={t('common.cancel')} variant="plain" onPress={reset} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 1, borderRadius: radius.l },
  hint: { flexDirection: 'row', gap: spacing.s, alignItems: 'center', padding: spacing.m, borderRadius: radius.m, marginTop: spacing.m },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s, padding: spacing.m },
  dexItem: { width: '31.5%', alignItems: 'center', padding: spacing.s, borderRadius: radius.m, gap: 4, minHeight: 92, justifyContent: 'center' },
});
