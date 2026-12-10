import { Tabs } from 'expo-router';
import { Icon } from '../../components/ui';
import { useI18n } from '../../i18n/useI18n';
import { fonts, useTheme } from '../../theme';

/** Веб-версия: нижняя панель вкладок в стиле Material 3 (на телефонах используется системная NativeTabs). */
export default function TabsLayout() {
  const c = useTheme();
  const { t } = useI18n();
  const icon = (android: 'waves' | 'photo_camera' | 'grid_view' | 'settings') =>
    function TabIcon({ color }: { color: unknown }) {
      return <Icon name={{ ios: 'circle', android }} color={typeof color === 'string' ? color : c.tint} size={24} />;
    };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.tint,
        tabBarInactiveTintColor: c.secondaryLabel,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.separator, height: 64 },
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
      }}
    >
      <Tabs.Screen name="tides" options={{ title: t('tab.tides'), tabBarIcon: icon('waves') }} />
      <Tabs.Screen name="catch" options={{ title: t('tab.catch'), tabBarIcon: icon('photo_camera') }} />
      <Tabs.Screen name="album" options={{ title: t('tab.album'), tabBarIcon: icon('grid_view') }} />
      <Tabs.Screen name="settings" options={{ title: t('tab.settings'), tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
