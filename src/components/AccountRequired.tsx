import { router } from 'expo-router';
import { useI18n } from '../i18n/useI18n';
import { spacing } from '../theme';
import { Mascot } from './Mascot';
import { Button, Card, EmptyState, Screen } from './ui';

/** Заглушка для разделов, которые работают через аккаунт семьи (коллекция в облаке, распознавание). */
export function AccountRequired() {
  const { t } = useI18n();
  return (
    <Screen>
      <Card style={{ paddingVertical: spacing.l }}>
        <EmptyState
          art={<Mascot mood="warning" size={140} accessibilityLabel={t('mascot.a11y')} />}
          title={t('account.required.title')}
          body={t('account.required.body')}
          action={<Button title={t('account.required.cta')} variant="coral" icon={{ ios: 'person.2.fill', android: 'family_restroom' }} onPress={() => router.push('/account')} style={{ alignSelf: 'stretch', marginTop: spacing.s }} />}
        />
      </Card>
    </Screen>
  );
}
