import * as Location from 'expo-location';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, TextInput } from 'react-native';
import { Button, Row, Screen, Section, Txt } from '../components/ui';
import { useI18n } from '../i18n/useI18n';
import { beachText, distanceKm, presetBeaches, type Beach } from '../lib/beaches';
import { newId, useApp } from '../lib/store';
import { radius, spacing, type, useTheme } from '../theme';

export default function BeachesScreen() {
  const c = useTheme();
  const { t, lang } = useI18n();
  const { beach, customBeaches, selectBeach, addCustomBeach } = useApp();
  const [query, setQuery] = useState('');
  const [here, setHere] = useState<{ lat: number; lon: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const filter = (list: Beach[]) => {
    const q = query.trim().toLowerCase();
    const out = q
      ? list.filter((b) => {
          const tx = beachText(b, lang, t('beaches.my'));
          return `${b.name} ${b.region} ${b.en?.name ?? ''} ${b.en?.region ?? ''} ${b.pt?.region ?? ''} ${tx.name}`.toLowerCase().includes(q);
        })
      : list;
    return here ? [...out].sort((a, b) => distanceKm(here, a) - distanceKm(here, b)) : out;
  };
  const presets = useMemo(() => filter(presetBeaches), [query, here, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const saved = useMemo(() => filter(customBeaches).slice(0, 5), [customBeaches, query, here, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (b: Beach) => {
    await selectBeach(b);
    router.back();
  };

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('beaches.perm.title'), t('beaches.perm.body'));
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      setHere(p);
      const b: Beach = { id: `here-${newId()}`, name: 'my', region: `${p.lat.toFixed(2)}, ${p.lon.toFixed(2)}`, lat: p.lat, lon: p.lon, emoji: '📍', custom: true };
      await addCustomBeach(b);
      await pick(b);
    } catch {
      Alert.alert(t('beaches.fail'));
    } finally {
      setLocating(false);
    }
  };

  const renderRow = (b: Beach) => {
    const tx = beachText(b, lang, t('beaches.my'));
    return (
      <Row
        key={b.id}
        leading={<Txt style={{ fontSize: 26, lineHeight: 32, width: 32, textAlign: 'center' }}>{b.emoji}</Txt>}
        title={tx.name}
        subtitle={tx.region}
        value={here ? t('beaches.km', { n: Math.round(distanceKm(here, b)) }) : undefined}
        checked={b.id === beach.id}
        onPress={() => pick(b)}
      />
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerSearchBarOptions: Platform.OS === 'web' ? undefined : { placeholder: t('beaches.search'), onChangeText: (e) => setQuery(e.nativeEvent.text), hideWhenScrolling: false },
        }}
      />
      <Screen>
        <Button title={t('beaches.here')} icon={{ ios: 'location.fill', android: 'near_me' }} loading={locating} onPress={useMyLocation} />
        {Platform.OS === 'web' ? (
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('beaches.search')}
            placeholderTextColor={c.secondaryLabel}
            style={[type.body, { backgroundColor: c.fill, color: c.label, borderRadius: radius.m, paddingHorizontal: spacing.l, minHeight: 40 }]}
          />
        ) : null}
        {saved.length ? (
          <Section title={t('beaches.saved')} inset={spacing.l + 32 + spacing.m}>
            {saved.map(renderRow)}
          </Section>
        ) : null}
        {presets.some((b) => b.country === 'PT') ? (
          <Section title={`🇵🇹 ${t('beaches.portugal')}`} inset={spacing.l + 32 + spacing.m}>
            {presets.filter((b) => b.country === 'PT').map(renderRow)}
          </Section>
        ) : null}
        {presets.some((b) => b.country !== 'PT') ? (
          <Section title={`🌍 ${t('beaches.world')}`} inset={spacing.l + 32 + spacing.m}>
            {presets.filter((b) => b.country !== 'PT').map(renderRow)}
          </Section>
        ) : null}
      </Screen>
    </>
  );
}
