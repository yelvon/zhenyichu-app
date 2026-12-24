import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { WardrobeProvider } from '../src/context/WardrobeContext';
import { configureNotifications } from '../src/lib/notifications';

/** 根布局：expo-router 默认使用 native-stack（导航原生化规则） */
// 只配置本地通知的前台展示，不请求权限、不联网
configureNotifications();

export default function RootLayout() {
  return (
    <ThemeProvider>
      <WardrobeProvider>
        <ThemedStack />
      </WardrobeProvider>
    </ThemeProvider>
  );
}

function ThemedStack() {
  const colors = useTheme();
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="add"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen name="item/[id]" />
        <Stack.Screen name="boxes" />
        <Stack.Screen name="cold-palace" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="vault" />
        <Stack.Screen
          name="batch-add"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="item/edit/[id]"
          options={{ presentation: 'modal', headerShown: false }}
        />
      </Stack>
    </>
  );
}
