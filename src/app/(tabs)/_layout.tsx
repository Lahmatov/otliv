import { NativeTabs } from 'expo-router/native-tabs';
import { useI18n } from '../../i18n/useI18n';
import { fonts, useTheme } from '../../theme';

/** Системная панель вкладок: Liquid Glass на iOS 26, Material 3 Navigation Bar на Android. */
export default function TabsLayout() {
  const c = useTheme();
  const { t } = useI18n();
  return (
    <NativeTabs tintColor={c.tint} minimizeBehavior="onScrollDown" labelStyle={{ fontFamily: fonts.bold, fontSize: 12 }}>
      <NativeTabs.Trigger name="tides">
        <NativeTabs.Trigger.Icon sf={{ default: 'water.waves', selected: 'water.waves' }} md="waves" />
        <NativeTabs.Trigger.Label>{t('tab.tides')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="catch">
        <NativeTabs.Trigger.Icon sf={{ default: 'camera', selected: 'camera.fill' }} md="photo_camera" />
        <NativeTabs.Trigger.Label>{t('tab.catch')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="album">
        <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} md="grid_view" />
        <NativeTabs.Trigger.Label>{t('tab.album')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
        <NativeTabs.Trigger.Label>{t('tab.settings')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
