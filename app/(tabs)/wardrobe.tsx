import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../../src/components/Chip';
import { ItemCard } from '../../src/components/ItemCard';
import { useWardrobe } from '../../src/context/WardrobeContext';
import {
  CATEGORIES,
  SUBCATEGORIES,
  type Category,
  type WardrobeItem,
} from '../../src/data/demoItems';
import { colors, radius, spacing } from '../../src/theme';

const ALL = '全部';
type CategoryFilter = typeof ALL | Category;

export default function WardrobeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items } = useWardrobe();
  const params = useLocalSearchParams<{ category?: string }>();

  const [category, setCategory] = useState<CategoryFilter>(ALL);
  const [subcategory, setSubcategory] = useState<string>(ALL);
  const [query, setQuery] = useState('');

  // 从首页类目块跳进来时应用类目参数
  useEffect(() => {
    if (params.category && (CATEGORIES as string[]).includes(params.category)) {
      setCategory(params.category as Category);
      setSubcategory(ALL);
    }
  }, [params.category]);

  const subcategoryOptions = useMemo<string[]>(() => {
    if (category === ALL) {
      // 全部时展示所有二级类目（选了仍然精确按 subcategory 过滤）
      return Array.from(new Set(Object.values(SUBCATEGORIES).flat()));
    }
    return SUBCATEGORIES[category];
  }, [category]);

  /** 精确筛选：一级类目、二级类目、关键词全部是精确/包含的确定性匹配 */
  const filtered = useMemo(() => {
    const q = query.trim();
    return items.filter((item) => {
      if (category !== ALL && item.category !== category) return false;
      if (subcategory !== ALL && item.subcategory !== subcategory) return false;
      if (q && !item.name.includes(q) && !item.subcategory.includes(q)) return false;
      return true;
    });
  }, [items, category, subcategory, query]);

  const onSelectCategory = useCallback((label: string) => {
    setCategory(label as CategoryFilter);
    setSubcategory(ALL);
  }, []);

  const onSelectSubcategory = useCallback((label: string) => {
    setSubcategory(label);
  }, []);

  const onPressItem = useCallback(
    (id: string) => {
      router.push({ pathname: '/item/[id]', params: { id } });
    },
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: WardrobeItem }) => {
      return (
        <View style={styles.cardWrap}>
          <ItemCard
            id={item.id}
            onPressItem={onPressItem}
            name={item.name}
            subcategory={item.subcategory}
            price={item.price}
            status={item.status}
            seasonsLabel={item.seasons.join(' · ')}
            gradientFrom={item.gradient[0]}
            gradientTo={item.gradient[1]}
            tileHeight={item.tileHeight}
            imageUri={item.imageUri}
          />
        </View>
      );
    },
    [onPressItem],
  );

  const keyExtractor = useCallback((item: WardrobeItem) => item.id, []);

  const countText =
    subcategory !== ALL
      ? `共 ${filtered.length} 件${subcategory}`
      : `共 ${filtered.length} 件单品`;

  const header = (
    <View>
      <View style={styles.titleRow}>
        <Text style={styles.title}>我的衣橱</Text>
        <View style={styles.filterBadge}>
          <Ionicons name="funnel-outline" size={20} color={colors.primary} />
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={19} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="搜索单品"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {query ? (
          <Pressable accessibilityRole="button" onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={19} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.chipRow}>
        {[ALL, ...CATEGORIES].map((label) => (
          <Chip
            key={label}
            label={label}
            selected={category === label}
            onPress={onSelectCategory}
            variant="solid"
          />
        ))}
      </View>

      <View style={styles.chipRow}>
        {[ALL, ...subcategoryOptions].map((label) => (
          <Chip
            key={label}
            label={label}
            selected={subcategory === label}
            onPress={onSelectSubcategory}
            variant="soft"
          />
        ))}
      </View>

      <Text style={styles.countText}>{countText}</Text>
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <FlashList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        numColumns={2}
        masonry
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>这里还空空的</Text>
            <Text style={styles.emptyText}>
              没有符合条件的单品，换个筛选试试，或者去添加一件新的吧。
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="添加单品"
        onPress={() => router.push('/add')}
        style={({ pressed }) => [styles.fab, pressed ? styles.fabPressed : null]}
      >
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // 底部留足 padding：FAB 悬浮在右下角，最后一行卡片文字不能被它遮挡
  listContent: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: 140,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  filterBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 46,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 0 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 },
  countText: { fontSize: 13, color: colors.textSecondary, marginVertical: 12 },
  cardWrap: { paddingHorizontal: 5 },
  empty: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.text },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  fabPressed: { opacity: 0.8 },
});
