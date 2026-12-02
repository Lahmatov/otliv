import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Switch, TextInput, View } from 'react-native';
import { useAuth } from '../../../lib/auth';
import { ParentalGate } from '../../../components/ParentalGate';
import { Button, IconBadge, Row, Screen, Section, Txt } from '../../../components/ui';
import { LANGS, type Lang, type LangPref } from '../../../i18n';
import { useI18n } from '../../../i18n/useI18n';
import { KeyError, useApp, type ThemePref } from '../../../lib/store';
import { radius, spacing, type, useTheme } from '../../../theme';

const BADGE_INSET = spacing.l + 30 + spacing.m;

export default function SettingsScreen() {
  const c = useTheme();
  const { t } = useI18n();
  const { apiKey, setApiKey, langPref, setLangPref, themePref, setThemePref, soundOn, setSoundOn, setOnboarded } = useApp();
  const auth = useAuth();
  const [draft, setDraft] = useState('');

  const masked = apiKey ? `${apiKey.slice(0, 10)}…${apiKey.slice(-4)}` : null;

  const saveKey = async () => {
    try {
      await setApiKey(draft);
      setDraft('');
    } catch (e) {
      const msg = e instanceof KeyError ? t(e.code === 'invalid' ? 'settings.key.invalid' : 'settings.key.noSecure') : String(e);
      Alert.alert(t('settings.key.notSaved'), msg);
    }
  };

  const themes: { id: ThemePref; label: string }[] = [
    { id: 'system', label: t('settings.system') },
    { id: 'light', label: t('settings.light') },
    { id: 'dark', label: t('settings.dark') },
  ];
  const langs: { id: LangPref; label: string }[] = [
    { id: 'system', label: t('settings.system') },
    ...(Object.keys(LANGS) as Lang[]).map((id) => ({ id, label: LANGS[id].name })),
  ];

  return (
    <Screen>
      <Section title={t('account.title')} inset={BADGE_INSET}>
        <Row
          leading={<IconBadge name={{ ios: 'person.2.fill', android: 'family_restroom' }} color={auth.registered ? c.green : c.coral} />}
          title={auth.registered ? (auth.profile?.childNickname ? t('account.explorer', { name: auth.profile.childNickname }) : t('account.title')) : t('welcome.signup')}
          subtitle={auth.registered ? (auth.email ?? undefined) : auth.available ? t('account.required.body') : t('account.notConfigured')}
          chevron
          onPress={() => router.push('/account')}
        />
        {auth.registered ? <Row leading={<IconBadge name={{ ios: 'sparkles', android: 'auto_awesome' }} color={c.purple} />} title={t('settings.ai')} value={t('settings.ai.account')} /> : null}
      </Section>

      <Section inset={BADGE_INSET}>
        <Row
          leading={<IconBadge name={{ ios: 'speaker.wave.2.fill', android: 'volume_up' }} color={c.orange} />}
          title={t('settings.sound')}
          trailing={<Switch value={soundOn} onValueChange={(v) => setSoundOn(v)} trackColor={{ true: c.tint, false: c.fill }} accessibilityLabel={t('settings.sound')} />}
        />
        <Row
          leading={<IconBadge name={{ ios: 'face.smiling', android: 'mood' }} color={c.tint} />}
          title={t('settings.welcome')}
          chevron
          onPress={async () => {
            await setOnboarded(false);
            router.replace('/welcome');
          }}
        />
      </Section>

      <Section title={t('settings.appearance')}>
        {themes.map((x) => (
          <Row key={x.id} title={x.label} checked={themePref === x.id} onPress={() => setThemePref(x.id)} />
        ))}
      </Section>

      <Section title={t('settings.language')}>
        {langs.map((x) => (
          <Row key={x.id} title={x.label} checked={langPref === x.id} onPress={() => setLangPref(x.id)} />
        ))}
      </Section>

      <Section title={auth.registered ? `${t('settings.key')} · ${t('settings.ai.own')}` : t('settings.key')} footer={t('settings.key.footer')} inset={BADGE_INSET}>
        <ParentalGate>
          {masked ? (
            <View>
              <Row leading={<IconBadge name={{ ios: 'key.fill', android: 'key' }} color={c.green} />} title={t('settings.key.connected')} value={masked} />
              <View style={{ height: 0.5, backgroundColor: c.separator, marginLeft: BADGE_INSET }} />
              <Row
                title={t('settings.key.disconnect')}
                destructive
                onPress={() =>
                  Alert.alert(t('settings.key.disconnect.title'), t('settings.key.disconnect.body'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('settings.key.disconnect'), style: 'destructive', onPress: () => setApiKey(null) },
                  ])
                }
              />
            </View>
          ) : (
            <View style={{ padding: spacing.l, gap: spacing.m }}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={t('settings.key.ph')}
                placeholderTextColor={c.secondaryLabel}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                maxLength={300}
                textContentType="password"
                importantForAutofill="no"
                style={[type.body, { color: c.label, backgroundColor: c.fill, borderRadius: radius.m, paddingHorizontal: spacing.l, minHeight: 44 }]}
                accessibilityLabel={t('settings.key')}
              />
              <Button title={t('common.save')} onPress={saveKey} disabled={!draft.trim()} />
              <Button
                title={t('settings.key.where')}
                variant="plain"
                compact
                icon={{ ios: 'arrow.up.right.square', android: 'open_in_new' }}
                onPress={() => Linking.openURL('https://platform.claude.com/settings/keys')}
              />
            </View>
          )}
        </ParentalGate>
      </Section>

      <Section title={t('settings.rules')} inset={BADGE_INSET}>
        <Row leading={<IconBadge name={{ ios: 'figure.2.and.child.holdinghands', android: 'family_restroom' }} color={c.tint} />} title={t('settings.rule1')} />
        <Row leading={<IconBadge name={{ ios: 'clock.fill', android: 'schedule' }} color={c.orange} />} title={t('settings.rule2')} />
        <Row leading={<IconBadge name={{ ios: 'arrow.uturn.backward', android: 'undo' }} color={c.teal} />} title={t('settings.rule3')} />
        <Row leading={<IconBadge name={{ ios: 'camera.fill', android: 'photo_camera' }} color={c.purple} />} title={t('settings.rule4')} />
        <Row leading={<IconBadge name={{ ios: 'hand.raised.fill', android: 'back_hand' }} color={c.red} />} title={t('settings.rule5')} />
        <Row leading={<IconBadge name={{ ios: 'leaf.fill', android: 'eco' }} color={c.green} />} title={t('settings.rule6')} />
        <Row leading={<IconBadge name={{ ios: 'pawprint.fill', android: 'pets' }} color={c.orange} />} title={t('settings.rule7')} />
      </Section>

      <Section title={t('settings.about')}>
        <Row title={t('settings.about.data')} value="Open-Meteo · CC BY 4.0" />
        <Row title={t('settings.version')} value={Constants.expoConfig?.version ?? '1.0.0'} />
        {__DEV__ ? <Row title="Design system (dev)" chevron onPress={() => router.push('/design')} /> : null}
      </Section>

      <Txt variant="footnote" color={c.tertiaryLabel} style={{ textAlign: 'center' }}>
        {t('app.name')}
      </Txt>
    </Screen>
  );
}
