import { Jost_400Regular, Jost_500Medium, Jost_600SemiBold } from '@expo-google-fonts/jost';
import {
  Montserrat_300Light,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  useFonts,
} from '@expo-google-fonts/montserrat';
import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LockScreen, useAutoLock } from '@/components/LockScreen';
import { useAppEffects } from '@/lib/effects';
import { useLock, useLockHydrated } from '@/lib/lock';
import { useCloudSync } from '@/lib/sync';
import { useHydrated } from '@/store';
import { useTheme } from '@/theme';

function Effects() {
  useAppEffects();
  useAutoLock();
  useCloudSync();
  return null;
}

// Keep the native splash up until fonts and saved data are ready.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Montserrat_300Light,
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Jost_400Regular,
    Jost_500Medium,
    Jost_600SemiBold,
  });
  const dataReady = useHydrated();
  const lockReady = useLockHydrated();
  const hydrated = dataReady && lockReady;
  const locked = useLock((s) => s.locked);
  const { c, mode } = useTheme();
  const ready = fontsLoaded && hydrated;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!fontsLoaded || !hydrated) return <View style={{ flex: 1, backgroundColor: c.header }} />;

  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: c.bg, card: c.bg, text: c.text, border: c.border, primary: c.accent },
  };

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navTheme}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Effects />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.header }, animation: 'slide_from_right' }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
        {locked ? <LockScreen /> : null}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
