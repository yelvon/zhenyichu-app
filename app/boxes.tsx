import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWardrobe } from '../src/context/WardrobeContext';
import type { WardrobeItem } from '../src/data/demoItems';
import { radius, makeSoftShadow, spacing, type ThemeColors } from '../src/theme';
import { useTheme } from '../src/context/ThemeContext';

const NO_BOX = '未填箱号';

/**
 * 收纳箱子清单：按箱号分组看换季收纳的单品，点开箱子看内容，
 * 点单品进详情。找东西时先查箱号，不用一个个箱子翻。
 */
export default function BoxesScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items } = useWardrobe();
  const [expandedBox, setExpandedBox] = useState<string | null>(null);

  const boxes = useMemo(() => {
    // key 带前缀，避免真实箱号恰好叫「未填箱号」时和未填组混在一起
    const map = new Map<string, { label: string; items: WardrobeItem[] }>();
    for (const item of items) {
      if (item.status !== '换季收纳') continue;
      const trimmed = item.storageBox?.trim();
      const key = trimmed ? `box:${trimmed}` : 'box:__none__';
      const entry = map.get(key) ?? { label: trimmed || NO_BOX, items: [] };
      entry.items.push(item);
      map.set(key, entry);
    }
    return Array.from(map.entries())
      .map(([key, entry]) => ({ key, box: entry.label, items: entry.items }))
      .sort((a, b) => {
        if (a.key === 'box:__none__') return 1;
        if (b.key === 'box:__none__') return -1;
        return a.box.localeCompare(b.box, 'zh-Hans-CN');
      });
  }, [items]);

  const totalStored = boxes.reduce((sum, entry) => sum + entry.items.length, 0);

  const toggleBox = useCallback((box: string) => {
    setExpandedBox((prev) => (prev === box ? null : box));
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
        <Text style={styles.headerTitle}>收纳箱子</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>
          {totalStored > 0
            ? `换季收纳中共 ${totalStored} 件，分布在 ${boxes.length} 个箱子（组）里`
            : '还没有换季收纳的单品'}
        </Text>

        {boxes.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="cube-outline" size={44} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>箱子还是空的</Text>
            <Text style={styles.emptyText}>
              在衣橱页长按多选单品，点「改箱号」就能一整批收进箱子，
              这里会按箱号列出来。
            </Text>
          </View>
        ) : (
          boxes.map(({ key, box, items: boxItems }) => {
            const expanded = expandedBox === key;
            return (
              <View key={key} style={styles.boxCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => toggleBox(key)}
                  style={({ pressed }) => [
                    styles.boxHeader,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <View style={styles.boxIcon}>
                    <Ionicons
                      name="cube-outline"
                      size={22}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.boxTitleWrap}>
                    <Text style={styles.boxTitle}>{box}</Text>
                    <Text style={styles.boxCount}>{boxItems.length} 件</Text>
                  </View>
                  <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={colors.textMuted}
                  />
                </Pressable>

                {expanded
                  ? boxItems.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/item/[id]',
                            params: { id: item.id },
                          })
                        }
                        style={({ pressed }) => [
                          styles.itemRow,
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
                            <Text style={styles.thumbText}>
                              {item.subcategory}
                            </Text>
                          </LinearGradient>
                        )}
                        <View style={styles.itemTextWrap}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <Text style={styles.itemMeta}>
                            {item.category} · {item.subcategory}
                            {item.seasons.length > 0
                              ? ` · ${item.seasons.join(' ')}`
                              : ''}
                          </Text>
                        </View>
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={colors.textMuted}
                        />
                      </Pressable>
                    ))
                  : null}
              </View>
            );
          })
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
  subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 6 },
  empty: { alignItems: 'center', paddingTop: 72, paddingHorizontal: 28 },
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
  boxCard: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 14,
    ...makeSoftShadow(colors),
  },
  boxHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  boxIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxTitleWrap: { flex: 1 },
  boxTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  boxCount: { fontSize: 13, color: colors.textSecondary, marginTop: 3 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 14,
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  thumb: { width: 48, height: 58, borderRadius: 10 },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  thumbText: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
  },
  itemTextWrap: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: '600', color: colors.text },
  itemMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
  pressed: { opacity: 0.75 },
});
