import { Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black, useFonts } from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { AppStoreProvider, useApp } from '../lib/store';
import { colors, fonts } from '../theme';

function Gate() {
  const { ready } = useApp();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sky }}>
        <ActivityIndicator size="large" color={colors.ink} />
      </View>
    );
  }
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.sky },
        headerTitleStyle: { fontFamily: fonts.bold, color: colors.ink },
        headerTintColor: colors.ink,
        contentStyle: { backgroundColor: colors.skyLight },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="beaches" options={{ presentation: 'modal', title: 'Выбери пляж' }} />
      <Stack.Screen name="creature/[id]" options={{ title: 'Карточка' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.sky }} />;
  return (
    <AppStoreProvider>
      <StatusBar style="dark" />
      <Gate />
    </AppStoreProvider>
  );
}
