import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  DURATION,
  EASE_IN_OUT,
  EASE_OUT,
  PRESS_SCALE_BUTTON,
  SPRING_POP,
  SPRING_PRESS,
  staggerDelay,
  useReducedMotion,
} from '../lib/motion';

/**
 * 通用动效小组件，全部基于项目已有的 react-native-reanimated，
 * 只动 transform/opacity；系统开启「减弱动态效果」时直接落到终态。
 */

/** 入场：淡入 + 轻微上移，可带 stagger 序号 */
export const FadeInUp = memo(function FadeInUp({
  index = 0,
  style,
  children,
}: {
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(
      staggerDelay(index),
      withTiming(1, { duration: DURATION.slow, easing: EASE_OUT }),
    );
    // 只在挂载时入场一次；index 变化（筛选重排）不重播，避免列表闪烁
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 14 }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
});

/**
 * 数字滚动（NumberFlow 理念的 RN 版）：数值变化时平滑数过去，
 * 而不是瞬间跳变。只用于统计数字，帧率由 rAF 控制、量小不伤性能。
 */
export const AnimatedNumber = memo(function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  style,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  style?: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const from = fromRef.current;
    if (reduced || from === value) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const start = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / DURATION.slow);
      // easeOutQuart，与 EASE_OUT 同节奏
      const eased = 1 - Math.pow(1 - t, 4);
      const current = Math.round(from + (value - from) * eased);
      setDisplay(current);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      fromRef.current = value;
    };
  }, [value, reduced]);

  return (
    <Text style={style}>
      {prefix}
      {display}
      {suffix}
    </Text>
  );
});

/**
 * 状态变化时让子元素「跳」一下（爱心/对勾/完成态反馈）。
 * trigger 变化才跳，首次挂载不跳。
 */
export const PopOnChange = memo(function PopOnChange({
  trigger,
  children,
}: {
  trigger: boolean | number | string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const firstRef = useRef(true);

  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    if (reduced) return;
    scale.value = withSequence(
      withSpring(1.35, SPRING_POP),
      withSpring(1, SPRING_POP),
    );
  }, [trigger, reduced, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
});

/** 空状态图标：极轻的上下漂浮，暗示「等你来填」，不做动态背景抢戏 */
export const Floaty = memo(function Floaty({
  children,
}: {
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const offset = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(offset);
      offset.value = 0;
      return;
    }
    offset.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1600, easing: EASE_IN_OUT }),
        withTiming(0, { duration: 1600, easing: EASE_IN_OUT }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(offset);
  }, [reduced, offset]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
  }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
});

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** 带按压回弹的按钮容器：主按钮（保存等）统一用这个手感 */
export function PressableScale({
  onPress,
  style,
  accessibilityLabel,
  children,
}: {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={() => {
        if (!reduced) scale.value = withSpring(PRESS_SCALE_BUTTON, SPRING_PRESS);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, SPRING_PRESS);
      }}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
