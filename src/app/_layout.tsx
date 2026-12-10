import { Alegreya_800ExtraBold, Alegreya_900Black } from '@expo-google-fonts/alegreya';
import { Caveat_700Bold } from '@expo-google-fonts/caveat';
import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, useFonts } from '@expo-google-fonts/nunito';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { stackOptions } from '../components/stackOptions';
import { useI18n } from '../i18n/useI18n';
import { AuthProvider } from '../lib/auth';
import { setSoundEnabled } from '../lib/sound';
import { AppStoreProvider, useApp } from '../lib/store';
import { useTheme } from '../theme';

function Root() {
  const { ready, soundOn } = useApp();
  const c = useTheme();
  const { t } = useI18n();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  useEffect(() => setSoundEnabled(soundOn), [soundOn]);

  const navTheme = c.dark
    ? { ...DarkTheme, colors: { ...DarkTheme.colors, primary: c.tint, background: c.bg, card: c.card, text: c.label, border: c.separator } }
    : { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: c.tint, background: c.bg, card: c.card, text: c.label, border: c.separator } };

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator />
      </View>
    );
  }
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack screenOptions={stackOptions(c)}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="design" options={{ title: 'Design system' }} />
        <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="account" options={{ presentation: 'modal', headerLargeTitleEnabled: false }} />
        <Stack.Screen
          name="beaches"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.6, 1],
            sheetGrabberVisible: true,
            headerLargeTitleEnabled: false,
            title: t('beaches.title'),
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, Alegreya_800ExtraBold, Alegreya_900Black, Caveat_700Bold });
  if (!fontsLoaded) return null;
  return (
    <AppStoreProvider>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </AppStoreProvider>
  );
}
