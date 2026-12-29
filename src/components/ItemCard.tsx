import { memo, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { radius, makeSoftShadow, type ThemeColors } from '../theme';
import { useTheme } from '../context/ThemeContext';
import {
  DURATION,
  EASE_OUT,
  PRESS_SCALE_CARD,
  SPRING_POP,
  SPRING_PRESS,
  staggerDelay,
  useReducedMotion,
} from '../lib/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * 瀑布流单品卡。按列表性能规则：只接收原始类型 props（字符串/数字），
 * memo 浅比较才能生效；图片用 expo-image（列表图优化规则）。
 * 无照片时用渐变块 + 品类文字占位，绝不引用外网图片。
 */
interface ItemCardProps {
  id: string;
  onPressItem?: (id: string) => void;
  onLongPressItem?: (id: string) => void;
  /** 多选模式中是否被选中（undefined = 非多选模式） */
  selected?: boolean;
  /** 批量建档待完善标记 */
  incomplete?: boolean;
  isDemo?: boolean;
  name: string;
  subcategory: string;
  price: number;
  status: string;
  seasonsLabel: string;
  gradientFrom: string;
  gradientTo: string;
  tileHeight: number;
  imageUri?: string;
  /** 入场 stagger 序号（首屏前几张依次淡入上移，之后直接出现） */
  enterIndex?: number;
}

export const ItemCard = memo(function ItemCard({
  id,
  onPressItem,
  onLongPressItem,
  selected,
  incomplete,
  isDemo,
  name,
  subcategory,
  price,
  status,
  seasonsLabel,
  gradientFrom,
  gradientTo,
  tileHeight,
  imageUri,
  enterIndex = 99,
}: ItemCardProps) {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reduced = useReducedMotion();
  // 入场进度与按压缩放分开两个 shared value，互不打架
  const enter = useSharedValue(reduced || enterIndex > 8 ? 1 : 0);
  const pressScale = useSharedValue(1);
  const badgeScale = useSharedValue(1);
  const firstSelectRef = useRef(true);

  useEffect(() => {
    if (reduced || enterIndex > 8) {
      enter.value = 1;
      return;
    }
    enter.value = withDelay(
      staggerDelay(enterIndex),
      withTiming(1, { duration: DURATION.slow, easing: EASE_OUT }),
    );
    // 只在挂载时入场；FlashList 回收复用时不重播，避免滚动闪烁
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useEffect(() => {
    if (firstSelectRef.current) {
      firstSelectRef.current = false;
      return;
    }
    if (reduced || !selected) return;
    badgeScale.value = withSequence(
      withSpring(1.3, SPRING_POP),
      withSpring(1, SPRING_POP),
    );
  }, [selected, reduced, badgeScale]);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { translateY: (1 - enter.value) * 14 },
      { scale: pressScale.value },
    ],
  }));
  const badgeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={
        selected === undefined ? undefined : { selected }
      }
      onPress={onPressItem ? () => onPressItem(id) : undefined}
      onLongPress={
        onLongPressItem ? () => onLongPressItem(id) : undefined
      }
      onPressIn={() => {
        if (!reduced) pressScale.value = withSpring(PRESS_SCALE_CARD, SPRING_PRESS);
      }}
      onPressOut={() => {
        pressScale.value = withSpring(1, SPRING_PRESS);
      }}
      style={[
        styles.card,
        selected ? styles.cardSelected : null,
        cardAnimatedStyle,
      ]}
    >
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={[styles.media, { height: tileHeight }]}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <LinearGradient
          colors={[gradientFrom, gradientTo]}
          style={[styles.media, styles.placeholder, { height: tileHeight }]}
        >
          <Text style={styles.placeholderText}>{subcategory}</Text>
        </LinearGradient>
      )}
      {selected !== undefined ? (
        <Animated.View
          style={[
            styles.selectBadge,
            selected ? styles.selectBadgeOn : styles.selectBadgeOff,
            badgeAnimatedStyle,
          ]}
        >
          {selected ? (
            <Ionicons name="checkmark" size={16} color="#FFFFFF" />
          ) : null}
        </Animated.View>
      ) : null}
      {isDemo ? (
        <View style={[styles.demoBadge, incomplete ? styles.demoBadgeBelow : null]}>
          <Text style={styles.demoBadgeText}>示例</Text>
        </View>
      ) : null}
      {incomplete ? (
        <View style={styles.incompleteBadge}>
          <Text style={styles.incompleteBadgeText}>待完善</Text>
        </View>
      ) : null}
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {name}
        </Text>
        <Text style={styles.meta}>
          ¥{price} · {status}
        </Text>
        <Text style={styles.meta}>{seasonsLabel}</Text>
      </View>
    </AnimatedPressable>
  );
});

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: 'hidden',
    marginBottom: 12,
    ...makeSoftShadow(colors),
  },
  cardSelected: { borderWidth: 2, borderColor: colors.primary },
  selectBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  selectBadgeOn: { backgroundColor: colors.primary },
  selectBadgeOff: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1.5,
    borderColor: colors.textMuted,
  },
  incompleteBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: colors.primary,
    borderRadius: radius.chip,
    paddingHorizontal: 10,
    paddingVertical: 3,
    zIndex: 1,
  },
  incompleteBadgeText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  demoBadge: {
    position: 'absolute', top: 10, left: 10, zIndex: 1,
    backgroundColor: 'rgba(43,35,38,0.62)', borderRadius: radius.chip,
    paddingHorizontal: 10, paddingVertical: 3,
  },
  demoBadgeBelow: { top: 38 },
  demoBadgeText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  media: {
    width: '100%',
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: {
    fontSize: 22,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
    letterSpacing: 4,
  },
  body: { paddingHorizontal: 12, paddingVertical: 10 },
  name: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
});
