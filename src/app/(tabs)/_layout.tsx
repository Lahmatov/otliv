import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors, fonts } from '../../theme';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: focused ? 28 : 24, opacity: focused ? 1 : 0.6 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.sky },
        headerTitleStyle: { fontFamily: fonts.bold, color: colors.ink, fontSize: 22 },
        tabBarStyle: { backgroundColor: colors.sand, borderTopWidth: 3, borderTopColor: colors.ink, height: 74, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.skyLight },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Приливы', tabBarIcon: icon('🌊') }} />
      <Tabs.Screen name="catch" options={{ title: 'Поймать', tabBarIcon: icon('📸') }} />
      <Tabs.Screen name="collection" options={{ title: 'Альбом', tabBarIcon: icon('🦀') }} />
      <Tabs.Screen name="settings" options={{ title: 'Настройки', tabBarIcon: icon('🔑') }} />
    </Tabs>
  );
}
