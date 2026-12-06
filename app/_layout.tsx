import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { WardrobeProvider } from '../src/context/WardrobeContext';
import { colors } from '../src/theme';

/** 根布局：expo-router 默认使用 native-stack（导航原生化规则） */
export default function RootLayout() {
  return (
    <WardrobeProvider>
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
        <Stack.Screen
          name="item/edit/[id]"
          options={{ presentation: 'modal', headerShown: false }}
        />
      </Stack>
    </WardrobeProvider>
  );
}
