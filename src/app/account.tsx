// Аккаунт семьи. Всё за родительским замком: вход → согласие родителя + прозвище ребёнка → управление (синхронизация, выход, удаление).
import * as AppleAuthentication from 'expo-apple-authentication';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, TextInput, View } from 'react-native';
import { Mascot } from '../components/Mascot';
import { ParentalGate } from '../components/ParentalGate';
import { Button, Card, Icon, Row, Screen, Section, Txt } from '../components/ui';
import { useI18n } from '../i18n/useI18n';
import { AuthError, useAuth } from '../lib/auth';
import { MAX_NICKNAME_LENGTH } from '../lib/store';
import { radius, spacing, type, useTheme } from '../theme';

const PRIVACY_URL = 'https://otliv.app/privacy';

export default function AccountScreen() {
  const c = useTheme();
  const { t, lang } = useI18n();
  const auth = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [consent, setConsent] = useState(false);
  const [nickname, setNickname] = useState('');
  const [appleOk, setAppleOk] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleOk).catch(() => {});
  }, []);

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    try {
      await fn();
    } catch (e) {
      const k = e instanceof AuthError ? e.code : 'failed';
      if (k !== 'cancelled') Alert.alert(t(`account.err.${k}`));
    } finally {
      setBusy(null);
    }
  };

  const inputStyle = [type.body, { color: c.label, backgroundColor: c.fill, borderRadius: radius.m, paddingHorizontal: spacing.l, minHeight: 50 }];

  if (!auth.available) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('account.title') }} />
        <Card style={{ alignItems: 'center', gap: spacing.m }}>
          <Mascot mood="unsure" size={110} />
          <Txt style={{ textAlign: 'center' }}>{t('account.notConfigured')}</Txt>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t('account.title') }} />
      <ParentalGate>
        {!auth.session ? (
          <View style={{ gap: spacing.l }}>
            <Card style={{ alignItems: 'center', gap: spacing.m }}>
              <Mascot mood="happy" size={110} />
              <Txt style={{ textAlign: 'center' }}>{t('account.why')}</Txt>
            </Card>
            {appleOk ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={c.dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={radius.pill}
                style={{ height: 56 }}
                onPress={() => run('apple', auth.signInWithApple)}
              />
            ) : null}
            <Button title={t('account.google')} variant="tinted" icon={{ ios: 'globe', android: 'public' }} loading={busy === 'google'} onPress={() => run('google', auth.signInWithGoogle)} />
            <Section title={t('account.email')}>
              <View style={{ padding: spacing.l, gap: spacing.m }}>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder={t('account.email.ph')}
                  placeholderTextColor={c.secondaryLabel}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  style={inputStyle}
                  accessibilityLabel={t('account.email.ph')}
                />
                {codeSent ? (
                  <>
                    <Txt variant="footnote" color={c.secondaryLabel}>
                      {t('account.code.sent', { email: email.trim() })}
                    </Txt>
                    <TextInput
                      value={code}
                      onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))}
                      placeholder={t('account.code.ph')}
                      placeholderTextColor={c.secondaryLabel}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      autoComplete="one-time-code"
                      style={inputStyle}
                      accessibilityLabel={t('account.code.ph')}
                    />
                    <Button title={t('account.code.verify')} loading={busy === 'verify'} disabled={code.length < 6} onPress={() => run('verify', () => auth.verifyEmailCode(email, code))} />
                  </>
                ) : (
                  <Button
                    title={t('account.email.send')}
                    loading={busy === 'email'}
                    disabled={!/^\S+@\S+\.\S+$/.test(email.trim())}
                    onPress={() =>
                      run('email', async () => {
                        await auth.sendEmailCode(email);
                        setCodeSent(true);
                      })
                    }
                  />
                )}
              </View>
            </Section>
          </View>
        ) : !auth.profile ? (
          <View style={{ gap: spacing.l }}>
            <Section title={t('consent.title')}>
              <Pressable onPress={() => setConsent((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: consent }} style={{ flexDirection: 'row', gap: spacing.m, padding: spacing.l }}>
                <View style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: c.tint, backgroundColor: consent ? c.tint : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
                  {consent ? <Icon name={{ ios: 'checkmark', android: 'check' }} size={16} color={c.onTint} /> : null}
                </View>
                <Txt variant="callout" style={{ flex: 1 }}>
                  {t('consent.body')}
                </Txt>
              </Pressable>
              <Row title={t('consent.terms')} tint chevron onPress={() => Linking.openURL(PRIVACY_URL)} />
            </Section>
            <Section title={t('profile.title')} footer={t('profile.hint')}>
              <View style={{ padding: spacing.l }}>
                <TextInput value={nickname} onChangeText={setNickname} maxLength={MAX_NICKNAME_LENGTH} placeholder={t('profile.ph')} placeholderTextColor={c.secondaryLabel} style={inputStyle} accessibilityLabel={t('profile.title')} />
              </View>
            </Section>
            <Button
              title={t('profile.done')}
              variant="coral"
              disabled={!consent}
              loading={busy === 'profile'}
              onPress={() =>
                run('profile', async () => {
                  await auth.completeProfile({ childNickname: nickname, locale: lang });
                  router.back();
                })
              }
            />
          </View>
        ) : (
          <View style={{ gap: spacing.l }}>
            <Card style={{ flexDirection: 'row', gap: spacing.m, alignItems: 'center' }}>
              <Mascot mood="happy" size={80} />
              <View style={{ flex: 1, gap: 2 }}>
                {auth.profile.childNickname ? <Txt variant="title3">{t('account.explorer', { name: auth.profile.childNickname })}</Txt> : null}
                <Txt variant="footnote" color={c.secondaryLabel}>
                  {t('account.signedIn', { email: auth.email ?? '—' })}
                </Txt>
              </View>
            </Card>
            <Section title={t('account.sync')}>
              <Row
                title={
                  auth.syncState === 'syncing'
                    ? t('account.sync.running')
                    : auth.syncState === 'offline'
                      ? t('account.sync.offline')
                      : auth.syncState === 'error'
                        ? t('account.sync.error')
                        : t('account.sync.ok')
                }
                leading={<Icon name={auth.syncState === 'idle' ? { ios: 'checkmark.icloud.fill', android: 'cloud_done' } : { ios: 'icloud', android: 'cloud' }} color={auth.syncState === 'error' ? c.orange : c.tint} />}
              />
              <Row title={t('account.sync.now')} tint onPress={() => auth.syncNow()} />
            </Section>
            <Section>
              <Row title={t('account.signOut')} tint onPress={() => auth.signOut()} />
              <Row
                title={t('account.delete')}
                destructive
                onPress={() =>
                  Alert.alert(t('account.delete.title'), t('account.delete.body'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('account.delete'), style: 'destructive', onPress: () => run('delete', auth.deleteAccount) },
                  ])
                }
              />
            </Section>
          </View>
        )}
      </ParentalGate>
    </Screen>
  );
}
