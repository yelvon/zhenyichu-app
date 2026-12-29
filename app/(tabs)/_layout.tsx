import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { type ThemeColors } from '../../src/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { PopOnChange } from '../../src/components/motion';

/**
 * expo-router 58 的 tabBar props 形状（公开入口未导出该类型，这里声明最小子集）：
 * { state, descriptors, emitter, navigateToTab, insets }
 */
interface PinkTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  navigateToTab: (routeKey: string) => void;
  insets: { bottom: number };
}

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_META: Record<string, { label: string; icon: IoniconName }> = {
  index: { label: '首页', icon: 'home-outline' },
  wardrobe: { label: '衣橱', icon: 'grid-outline' },
  outfits: { label: '穿搭', icon: 'sparkles-outline' },
  profile: { label: '我的', icon: 'person-outline' },
};

/**
 * 自定义底部 tab 栏：小红书层级：白底栏，选中图标+文字品牌红加小圆点，未选中灰。底部 padding 用导航传入的安全区 inset。
 */
function PinkTabBar({ state, navigateToTab, insets }: PinkTabBarProps) {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, index) => {
        const meta = TAB_META[route.name];
        if (!meta) return null;
        const focused = state.index === index;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}
            style={[styles.tab, focused ? styles.tabFocused : null]}
          >
            <PopOnChange trigger={focused}>
              <Ionicons
                name={meta.icon}
                size={21}
                color={focused ? colors.brandRed : colors.textMuted}
              />
            </PopOnChange>
            <Text style={[styles.label, focused ? styles.labelFocused : null]}>
              {meta.label}
            </Text>
            {focused ? <View style={styles.dot} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => (
        <PinkTabBar
          state={props.state}
          navigateToTab={props.navigateToTab}
          insets={props.insets}
        />
      )}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: '首页' }} />
      <Tabs.Screen name="wardrobe" options={{ title: '衣橱' }} />
      <Tabs.Screen name="outfits" options={{ title: '穿搭' }} />
      <Tabs.Screen name="profile" options={{ title: '我的' }} />
    </Tabs>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    paddingTop: 8,
    paddingHorizontal: 12,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
  tab: {
    flex: 1,
    minHeight: 52,
    marginHorizontal: 4,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabFocused: {},
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.brandRed },
  label: { fontSize: 13, color: colors.textMuted },
  labelFocused: { color: colors.brandRed, fontWeight: '700' },
});
