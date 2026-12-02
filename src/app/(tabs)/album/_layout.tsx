import { Stack } from 'expo-router';
import { stackOptions } from '../../../components/stackOptions';
import { useI18n } from '../../../i18n/useI18n';
import { useTheme } from '../../../theme';

export default function Layout() {
  const c = useTheme();
  const { t } = useI18n();
  return (
    <Stack screenOptions={stackOptions(c)}>
      <Stack.Screen name="index" options={{ title: t('tab.album') }} />
      <Stack.Screen name="[id]" options={{ title: t('creature.title'), headerLargeTitleEnabled: false }} />
    </Stack>
  );
}
