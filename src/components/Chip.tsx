import { memo, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import { radius, type ThemeColors } from '../theme';
import { useTheme } from '../context/ThemeContext';
import {
  PRESS_SCALE_BUTTON,
  SPRING_POP,
  SPRING_PRESS,
  useReducedMotion,
} from '../lib/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: (label: string) => void;
  /** solid = 一级类目（选中为实心莓果粉）；soft = 二级类目（选中为浅粉+粉边） */
  variant?: 'solid' | 'soft';
}

/** 胶囊 chip：Pressable（不用 TouchableOpacity），触控高度 ≥44px */
export const Chip = memo(function Chip({
  label,
  selected,
  onPress,
  variant = 'solid',
}: ChipProps) {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const firstRef = useRef(true);

  // 选中瞬间轻轻弹一下，筛选切换有落点感
  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    if (reduced || !selected) return;
    scale.value = withSequence(
      withSpring(1.06, SPRING_POP),
      withSpring(1, SPRING_POP),
    );
  }, [selected, reduced, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => onPress(label)}
      onPressIn={() => {
        if (!reduced) scale.value = withSpring(PRESS_SCALE_BUTTON, SPRING_PRESS);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, SPRING_PRESS);
      }}
      style={[
        styles.base,
        variant === 'solid' ? styles.solidBase : styles.softBase,
        selected
          ? variant === 'solid'
            ? styles.solidSelected
            : styles.softSelected
          : null,
        animatedStyle,
      ]}
    >
      <Text
        style={[
          styles.label,
          selected
            ? variant === 'solid'
              ? styles.labelSelectedSolid
              : styles.labelSelectedSoft
            : styles.labelDefault,
        ]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
});

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  base: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  solidBase: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  softBase: {
    backgroundColor: colors.chipBackground,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  solidSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  softSelected: {
    backgroundColor: colors.chipBackground,
    borderColor: colors.primary,
  },
  label: { fontSize: 15 },
  labelDefault: { color: colors.text },
  labelSelectedSolid: { color: '#FFFFFF', fontWeight: '600' },
  labelSelectedSoft: { color: colors.primaryDeep, fontWeight: '600' },
});
