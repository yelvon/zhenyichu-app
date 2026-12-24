import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../src/components/Chip';
import { useWardrobe } from '../src/context/WardrobeContext';
import type { WardrobeItem } from '../src/data/demoItems';
import { getIdleInfo, type IdleInfo } from '../src/lib/wear';
import { radius, makeSoftShadow, spacing, type ThemeColors } from '../src/theme';
import { useTheme } from '../src/context/ThemeContext';

const THRESHOLDS = [90, 180] as const;

/**
 * 冷宫清单：太久没穿的单品集中列出来，帮着决定「再穿一次」还是断舍离。
 * 口径：上次穿着距今天数；从未穿过的按入库天数，标注「从未穿过」。
 * 只读 wear_log 实时算，不存冗余数据。
 */
export default function ColdPalaceScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, wearLog, toggleWearToday } = useWardrobe();
  const [threshold, setThreshold] = useState<number>(90);

  const coldItems = useMemo(() => {
    const rows: { item: WardrobeItem; idle: IdleInfo }[] = [];
    for (const item of items) {
      const idle = getIdleInfo(wearLog, item);
      if (idle.idleDays >= threshold) {
        rows.push({ item, idle });
      }
    }
    return rows.sort((a, b) => b.idle.idleDays - a.idle.idleDays);
  }, [items, wearLog, threshold]);

  const totalValue = coldItems.reduce((sum, row) => sum + row.item.price, 0);

  const onSelectThreshold = useCallback((label: string) => {
    setThreshold(Number.parseInt(label, 10) || 90);
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="返回"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>冷宫清单</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.intro}>
          太久没被宠幸的单品都在这里。给它一次机会今天穿上，
          或者想想是不是该断舍离了。
        </Text>

        <View style={styles.chipRow}>
          {THRESHOLDS.map((days) => (
            <Chip
              key={days}
              label={`${days} 天没穿`}
              selected={threshold === days}
              onPress={onSelectThreshold}
              variant="solid"
            />
          ))}
        </View>

        <Text style={styles.summary}>
          {coldItems.length > 0
            ? totalValue > 0
              ? `共 ${coldItems.length} 件 · 合计 ¥${totalValue}`
              : `共 ${coldItems.length} 件`
            : '太棒了，这个档位没有闲置单品'}
        </Text>

        {coldItems.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons
              name="sunny-outline"
              size={44}
              color={colors.textMuted}
            />
            <Text style={styles.emptyTitle}>冷宫是空的</Text>
            <Text style={styles.emptyText}>
              {items.length === 0
                ? '衣橱里还没有单品，先添加几件，闲置太久的会自动出现在这里。'
                : `没有闲置满 ${threshold} 天的单品。继续在单品页点「今天穿了」记录，清单会一直准的。`}
            </Text>
          </View>
        ) : (
          coldItems.map(({ item, idle }) => (
            <View key={item.id} style={styles.card}>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/item/[id]',
                    params: { id: item.id },
                  })
                }
                style={({ pressed }) => [
                  styles.cardMain,
                  pressed ? styles.pressed : null,
                ]}
              >
                {item.imageUri ? (
                  <Image
                    source={{ uri: item.imageUri }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                ) : (
                  <LinearGradient
                    colors={[item.gradient[0], item.gradient[1]]}
                    style={[styles.thumb, styles.thumbPlaceholder]}
                  >
                    <Text style={styles.thumbText}>{item.subcategory}</Text>
                  </LinearGradient>
                )}
                <View style={styles.cardTextWrap}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {item.category} · {item.subcategory} · {item.status}
                  </Text>
                  <Text style={styles.idleText}>
                    {idle.neverWorn
                      ? `从未穿过 · 入库 ${idle.idleDays} 天`
                      : `${idle.idleDays} 天没穿 · 上次 ${idle.lastWornDate}`}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {idle.wearDays > 0
                      ? `穿过 ${idle.wearDays} 天${
                          item.price > 0
                            ? ` · ¥${item.price} · 单次约 ¥${Math.round(item.price / idle.wearDays)}`
                            : ''
                        }`
                      : item.price > 0
                        ? `¥${item.price} · 还没穿回本`
                        : '还没穿过'}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textMuted}
                />
              </Pressable>
              {item.status === '在家' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => toggleWearToday(item.id)}
                  style={({ pressed }) => [
                    styles.rescueButton,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Ionicons
                    name="shirt-outline"
                    size={17}
                    color={colors.primary}
                  />
                  <Text style={styles.rescueButtonText}>
                    今天穿它，救出冷宫
                  </Text>
                </Pressable>
              ) : (
                <Text style={styles.notHomeHint}>
                  现在{item.status}，取回来改成「在家」后就能记录穿着啦
                </Text>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 52,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  content: { paddingHorizontal: spacing.screenHorizontal },
  intro: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 21,
    marginTop: 6,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16 },
  summary: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 14,
    marginBottom: 4,
  },
  empty: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 28 },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    marginTop: 14,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 12,
    ...makeSoftShadow(colors),
  },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 56, height: 68, borderRadius: 12 },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  thumbText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
  },
  cardTextWrap: { flex: 1 },
  itemName: { fontSize: 16, fontWeight: '700', color: colors.text },
  itemMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  idleText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDeep,
    marginTop: 5,
  },
  rescueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.input,
    minHeight: 44,
    marginTop: 14,
  },
  notHomeHint: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 12,
  },
  rescueButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDeep,
  },
  pressed: { opacity: 0.75 },
});
