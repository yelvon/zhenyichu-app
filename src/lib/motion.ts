import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { Easing } from 'react-native-reanimated';

/**
 * 全 App 统一动效节奏（借鉴 Web 动效库的理念，用 Reanimated 原生实现，
 * 不引入任何 Web 库、不联网）。
 * 生动但克制：动效只做反馈与过渡，不抢衣物照片的戏，
 * 列表里只动 transform/opacity，避免伤滚动性能。
 */

/** 统一缓动曲线：出场快、落点柔（easeOutQuart 近似） */
export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
/** 入场曲线：先慢后快再收（easeInOut 近似） */
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

export const DURATION = {
  /** 按压、开关等即时反馈 */
  fast: 140,
  /** 常规过渡（筛选、数字滚动的单步） */
  base: 260,
  /** 入场、空状态 */
  slow: 420,
} as const;

/** 卡片/按钮按压回弹：轻压下去、松手弹回，略带 overshoot 才有生气 */
export const SPRING_PRESS = {
  damping: 16,
  stiffness: 320,
  mass: 0.7,
} as const;

/** 爱心/对勾等小图标跳动：更弹一点 */
export const SPRING_POP = {
  damping: 9,
  stiffness: 260,
  mass: 0.6,
} as const;

/** 按下时缩到的比例（卡片轻、按钮稍明显） */
export const PRESS_SCALE_CARD = 0.97;
export const PRESS_SCALE_BUTTON = 0.94;

/** 列表入场 stagger：只给首屏前几张，之后直接出现，避免滚动时排队动画 */
export const STAGGER_MAX_INDEX = 8;
export const STAGGER_STEP_MS = 36;

export function staggerDelay(index: number): number {
  return Math.min(index, STAGGER_MAX_INDEX) * STAGGER_STEP_MS;
}

/**
 * 尊重系统「减弱动态效果」：开启时所有装饰性动效直接落到终态。
 * 只读系统无障碍设置，不联网、不存数据。
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduced(value);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (value) => setReduced(value),
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduced;
}
