import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { CollectibleCard } from '../../../components/CollectibleCard';
import { Mascot } from '../../../components/Mascot';
import { CardReveal, ConfidenceMeter } from '../../../components/Reveal';
import { Button, Card, Chip, EmptyState, Icon, Screen, Txt } from '../../../components/ui';
import { useI18n } from '../../../i18n/useI18n';
import { beachText } from '../../../lib/beaches';
import { ClaudeError, identifyCreature, type IdentifyOutput } from '../../../lib/claude';
import { dex, groupInfo, placeHabitats, speciesFromDex, type CreatureGroup, type Place, type Species } from '../../../lib/creatures';
import { newId, persistFile, persistPhoto, useApp } from '../../../lib/store';
import { cutoutSubject, isCutoutSupported } from '../../../../modules/otliv-vision';
import { playSound } from '../../../lib/sound';
import { useAiTransport, useNeedsAccount } from '../../../lib/useAi';
import { AccountRequired } from '../../../components/AccountRequired';
import { alpha, radius, spacing, useTheme } from '../../../theme';

const PLACES: { id: Place; emoji: string }[] = [
  { id: 'beach', emoji: '🏖️' },
  { id: 'nature', emoji: '🌳' },
  { id: 'city', emoji: '🏙️' },
  { id: 'zoo', emoji: '🦁' },
];

interface Shot {
  uri: string; // уменьшенная копия во временной папке
  base64: string;
  /** Вырезанный стикер (если устройство умеет). */
  stickerUri?: string | null;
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
  const { beach, catches, addCatch } = useApp();
  const transport = useAiTransport();
  const needsAccount = useNeedsAccount();
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<IdentifyOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [filter, setFilter] = useState<CreatureGroup | 'all'>('all');
  const [place, setPlace] = useState<Place>('beach');
  const beachName = beachText(beach, lang, t('beaches.my')).name;

  const guide = useMemo(
    () =>
      dex
        .filter((e) => placeHabitats[place].includes(e.habitat) || (e.habitats ?? []).some((h) => placeHabitats[place].includes(h)))
        .map((e) => speciesFromDex(e, lang))
        .sort((a, b) => a.rarity - b.rarity || a.name.localeCompare(b.name, lang)),
    [lang, place],
  );
  const guideGroups = useMemo(() => [...new Set(guide.map((s) => s.group))], [guide]);

  const reset = () => {
    setShot(null);
    setResult(null);
    setError(null);
    setManual(false);
  };

  const errorText = (e: unknown) => (e instanceof ClaudeError ? t(`claude.${e.code}`, { s: e.status ?? '?' }) : t('claude.server', { s: '?' }));

  const identify = async (s: Shot) => {
    if (!transport) {
      setManual(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const loc = await quietLocation();
      setResult(await identifyCreature({ transport, lang, place, base64Jpeg: s.base64, beachName, lat: loc?.lat ?? beach.lat, lon: loc?.lon ?? beach.lon }));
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
      if (fromCamera) playSound('shutter');
      setBusy(true);
      const s = await prepare(res.assets[0].uri);
      setBusy(false);
      if (!s) {
        setError(t('catch.readFail'));
        return;
      }
      setShot(s);
      // Стикер вырезаем параллельно с распознаванием — это не блокирует результат.
      if (isCutoutSupported()) {
        cutoutSubject(s.uri)
          .then((sticker) => sticker && setShot((cur) => (cur && cur.uri === s.uri ? { ...cur, stickerUri: sticker } : cur)))
          .catch(() => {});
      }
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
    const stickerUri = shot?.stickerUri ? persistFile(shot.stickerUri, `${id}_sticker.png`) : null;
    await addCatch({ id, speciesKey: species.key, species, place, photoUri, stickerUri, caughtAt: new Date().toISOString(), beachName: place === 'beach' ? beachName : null, lat: loc?.lat ?? null, lon: loc?.lon ?? null, nickname: null, identifiedBy: by, confidence });
    reset();
    router.navigate({ pathname: '/album/[id]', params: { id, fresh: '1' } });
  };

  const isNew = (key: string) => !catches.some((x) => x.speciesKey === key);
  const unsure = result ? result.confidence < 0.5 || !result.isAnimal : false;

  if (needsAccount) return <AccountRequired />;

  return (
    <Screen>
      {!shot ? (
        <Card style={{ paddingVertical: spacing.l }}>
          <Txt variant="headline" style={{ textAlign: 'center' }}>
            {t('place.title')}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s, justifyContent: 'center', marginTop: spacing.s }}>
            {PLACES.map((p) => (
              <Chip key={p.id} label={`${p.emoji} ${t(`place.${p.id}`)}`} selected={place === p.id} onPress={() => setPlace(p.id)} />
            ))}
          </View>
          <EmptyState
            art={<Mascot mood="idle" size={150} accessibilityLabel={t('mascot.a11y')} />}
            title={t('catch.hero.title')}
            body={t('catch.hero.body')}
            action={
              <View style={{ alignSelf: 'stretch', gap: spacing.m, marginTop: spacing.s }}>
                <Button title={t('catch.camera')} variant="coral" icon={{ ios: 'camera.fill', android: 'photo_camera' }} onPress={() => take(true)} loading={busy} />
                <Button title={t('catch.library')} icon={{ ios: 'photo.on.rectangle', android: 'image' }} variant="tinted" onPress={() => take(false)} disabled={busy} />
              </View>
            }
          />
          {!transport ? (
            <View style={[styles.hint, { backgroundColor: c.cardInset }]}>
              <Icon name={{ ios: 'key.fill', android: 'key' }} size={18} color={c.secondaryLabel} />
              <Txt variant="footnote" color={c.secondaryLabel} style={{ flex: 1 }}>
                {t('catch.noKey')}
              </Txt>
            </View>
          ) : null}
        </Card>
      ) : null}

      {shot && (busy || (!result && !manual)) ? (
        <Card style={{ alignItems: 'center', gap: spacing.l }}>
          <Image source={{ uri: shot.uri }} style={styles.preview} accessibilityIgnoresInvertColors />
          {busy ? (
            <>
              <Mascot mood="curious" size={110} />
              <ConfidenceMeter busy />
              <Txt variant="headline">{t('catch.analyzing')}</Txt>
            </>
          ) : null}
        </Card>
      ) : null}

      {error ? (
        <Card style={{ gap: spacing.m, alignItems: 'center' }}>
          <Mascot mood="unsure" size={100} />
          <Txt style={{ textAlign: 'center' }}>{error}</Txt>
          <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap', justifyContent: 'center' }}>
            {shot ? <Button title={t('common.retry')} compact onPress={() => identify(shot)} /> : null}
            {shot ? <Button title={t('catch.wrong')} variant="tinted" compact onPress={() => setManual(true)} /> : null}
          </View>
        </Card>
      ) : null}

      {result && !manual ? (
        <View style={{ gap: spacing.l }}>
          <CardReveal rarity={result.species.rarity}>
            <CollectibleCard species={result.species} photoUri={shot?.uri} stickerUri={shot?.stickerUri} size="large" />
          </CardReveal>
          <Card style={{ gap: spacing.m }}>
            <View style={{ flexDirection: 'row', gap: spacing.m, alignItems: 'center' }}>
              <Mascot mood={unsure ? 'unsure' : 'happy'} size={72} />
              <View style={[styles.bubble, { backgroundColor: c.cardInset }]}>
                <Txt>{unsure ? t('catch.unsure') : `«${result.greeting}»`}</Txt>
              </View>
            </View>
            <ConfidenceMeter busy={false} confidence={result.confidence} />
            <Txt variant="caption" color={c.secondaryLabel} style={{ textAlign: 'center' }}>
              {t('ai.label')}
            </Txt>
            <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Chip label={isNew(result.species.key) ? `✨ ${t('catch.new')}` : t('catch.already')} color={isNew(result.species.key) ? alpha(c.sun, 0.45) : undefined} />
              <Chip label={t('catch.confidence', { p: Math.round(result.confidence * 100) })} />
            </View>
            <View style={[styles.hint, { backgroundColor: alpha(c.orange, 0.14), marginTop: 0 }]}>
              <Icon name={{ ios: 'hand.raised.fill', android: 'back_hand' }} size={20} color={c.orange} />
              <Txt variant="callout" style={{ flex: 1 }}>
                {result.species.safety}
              </Txt>
            </View>
            <Button title={t('catch.add')} icon={{ ios: 'plus.circle.fill', android: 'add_circle' }} onPress={() => save(result.species, 'claude', result.confidence)} />
            <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button title={t('catch.wrong')} variant="plain" compact onPress={() => setManual(true)} />
              <Button title={t('catch.retake')} variant="plain" compact onPress={reset} />
            </View>
          </Card>
        </View>
      ) : null}

      {manual && shot ? (
        <View style={{ gap: spacing.m }}>
          <Image source={{ uri: shot.uri }} style={[styles.preview, { alignSelf: 'center', width: 160 }]} />
          <Txt variant="title2">{t('catch.pick.title')}</Txt>
          <Txt color={c.secondaryLabel}>{t('catch.pick.body')}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.s }}>
            <Chip label={t('album.all')} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {guideGroups.map((g) => (
              <Chip key={g} label={`${groupInfo[g].emoji} ${t(`group.${g}`)}`} selected={filter === g} onPress={() => setFilter(g)} />
            ))}
          </ScrollView>
          <View style={styles.grid}>
            {guide
              .filter((sp) => filter === 'all' || sp.group === filter)
              .map((sp) => (
                <Pressable
                  key={sp.key}
                  onPress={() => save(sp, 'manual', null)}
                  accessibilityRole="button"
                  accessibilityLabel={sp.name}
                  android_ripple={{ color: c.fill }}
                  style={({ pressed }) => [styles.dexItem, { backgroundColor: alpha(groupInfo[sp.group].color, c.dark ? 0.25 : 0.15) }, pressed && { transform: [{ scale: 0.96 }] }]}
                >
                  <Txt style={{ fontSize: 34, lineHeight: 42 }}>{sp.emoji ?? groupInfo[sp.group].emoji}</Txt>
                  <Txt variant="caption" style={{ textAlign: 'center' }} numberOfLines={2}>
                    {sp.name}
                  </Txt>
                </Pressable>
              ))}
          </View>
          <Button title={t('common.cancel')} variant="plain" onPress={reset} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 1, borderRadius: radius.l },
  hint: { flexDirection: 'row', gap: spacing.s, alignItems: 'center', padding: spacing.m, borderRadius: radius.m, marginTop: spacing.m },
  bubble: { flex: 1, padding: spacing.m, borderRadius: radius.l, borderBottomLeftRadius: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  dexItem: { width: '31.5%', alignItems: 'center', padding: spacing.s, borderRadius: radius.m, gap: 4, minHeight: 104, justifyContent: 'center' },
});
