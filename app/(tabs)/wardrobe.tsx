import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddCategory } from '../../src/components/AddCategory';
import { Chip } from '../../src/components/Chip';
import { ItemCard } from '../../src/components/ItemCard';
import { FadeInUp, Floaty } from '../../src/components/motion';
import { useWardrobe } from '../../src/context/WardrobeContext';
import {
  ALL_SEASONS,
  ALL_STATUSES,
  type ItemStatus,
  type Season,
  type WardrobeItem,
} from '../../src/data/demoItems';
import { radius, makeSoftShadow, spacing, type ThemeColors } from '../../src/theme';
import { useTheme } from '../../src/context/ThemeContext';

const ALL = '全部';
type CategoryFilter = string;
type BatchPanel = 'status' | 'seasons' | 'box' | null;

export default function WardrobeScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    items,
    batchUpdateItems,
    categories,
    subcategoriesOf,
    addCategory,
    addSubcategory,
  } = useWardrobe();
  const params = useLocalSearchParams<{ category?: string }>();

  const [category, setCategory] = useState<CategoryFilter>(ALL);
  const [subcategory, setSubcategory] = useState<string>(ALL);
  const [query, setQuery] = useState('');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);

  // 多选模式：长按卡片进入，换季时一整柜一起改状态/季节/箱号
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchPanel, setBatchPanel] = useState<BatchPanel>(null);
  const [batchSeasons, setBatchSeasons] = useState<Season[]>([]);
  const [batchBox, setBatchBox] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

  // 从首页类目块跳进来时应用类目参数
  useEffect(() => {
    if (params.category && categories.includes(params.category)) {
      setCategory(params.category);
      setSubcategory(ALL);
    }
  }, [params.category, categories]);

  const subcategoryOptions = useMemo<string[]>(() => {
    if (category === ALL) {
      // 全部时展示所有二级类目（选了仍然精确按 subcategory 过滤）
      return Array.from(
        new Set(categories.flatMap((entry) => subcategoriesOf(entry))),
      );
    }
    return subcategoriesOf(category);
  }, [category, categories, subcategoriesOf]);

  /** 精确筛选：一级类目、二级类目、关键词全部是精确/包含的确定性匹配 */
  const filtered = useMemo(() => {
    const q = query.trim();
    return items.filter((item) => {
      if (onlyIncomplete && !item.incomplete) return false;
      if (category !== ALL && item.category !== category) return false;
      if (subcategory !== ALL && item.subcategory !== subcategory) return false;
      if (
        q &&
        ![
          item.name,
          item.category,
          item.subcategory,
          item.colorName,
          item.brand ?? '',
          item.note ?? '',
        ].some((field) => field.includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [items, category, subcategory, query, onlyIncomplete]);

  const incompleteCount = useMemo(
    () => items.filter((item) => item.incomplete).length,
    [items],
  );

  // 待完善全部补完后自动关掉筛选，避免停在空列表
  useEffect(() => {
    if (onlyIncomplete && incompleteCount === 0) {
      setOnlyIncomplete(false);
    }
  }, [onlyIncomplete, incompleteCount]);

  const onSelectCategory = useCallback((label: string) => {
    setCategory(label);
    setSubcategory(ALL);
  }, []);

  const clearFilters = useCallback(() => {
    setCategory(ALL);
    setSubcategory(ALL);
    setQuery('');
    setOnlyIncomplete(false);
  }, []);

  const onSelectSubcategory = useCallback((label: string) => {
    setSubcategory(label);
  }, []);

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedIds([]);
    setBatchPanel(null);
    setBatchSeasons([]);
    setBatchBox('');
  }, []);

  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id],
    );
  }, []);

  const onPressItem = useCallback(
    (id: string) => {
      if (selectMode) {
        toggleSelected(id);
        return;
      }
      router.push({ pathname: '/item/[id]', params: { id } });
    },
    [router, selectMode, toggleSelected],
  );

  const onLongPressItem = useCallback((id: string) => {
    setSelectMode(true);
    setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const selectAllFiltered = useCallback(() => {
    setSelectedIds(filtered.map((item) => item.id));
  }, [filtered]);

  const applyBatch = useCallback(
    async (
      patch: Parameters<typeof batchUpdateItems>[1],
      successText: (updatedCount: number) => string,
    ) => {
      if (selectedIds.length === 0 || batchBusy) return;
      setBatchBusy(true);
      try {
        const updatedCount = await batchUpdateItems(selectedIds, patch);
        Alert.alert('批量修改完成', successText(updatedCount));
        exitSelectMode();
      } catch {
        Alert.alert('没改成功', '这批单品没能更新，再试一次吧。');
      } finally {
        setBatchBusy(false);
      }
    },
    [selectedIds, batchBusy, batchUpdateItems, exitSelectMode],
  );

  const onBatchStatus = useCallback(
    (label: string) => {
      const status = label as ItemStatus;
      void applyBatch(
        { status },
        (count) => `已把 ${count} 件单品改为「${status}」。`,
      );
    },
    [applyBatch],
  );

  const toggleBatchSeason = useCallback((label: string) => {
    const season = label as Season;
    setBatchSeasons((prev) =>
      prev.includes(season)
        ? prev.filter((entry) => entry !== season)
        : [...prev, season],
    );
  }, []);

  const onApplyBatchSeasons = useCallback(() => {
    if (batchSeasons.length === 0) {
      Alert.alert('还没选季节', '先点选要设置的季节，再点应用。');
      return;
    }
    void applyBatch(
      { seasons: batchSeasons },
      (count) =>
        `已把 ${count} 件单品的季节改为「${batchSeasons.join(' · ')}」。`,
    );
  }, [applyBatch, batchSeasons]);

  const onApplyBatchBox = useCallback(() => {
    const box = batchBox.trim();
    if (!box) {
      Alert.alert('还没填箱号', '填一个箱号，比如「衣柜顶层 2 号箱」，再点应用。');
      return;
    }
    void applyBatch(
      { storageBox: box },
      (count) => `已把 ${count} 件单品收进「${box}」（状态改为换季收纳）。`,
    );
  }, [applyBatch, batchBox]);

  const renderItem = useCallback(
    ({ item, index }: { item: WardrobeItem; index: number }) => {
      return (
        <View style={styles.cardWrap}>
          <ItemCard
            id={item.id}
            onPressItem={onPressItem}
            onLongPressItem={onLongPressItem}
            selected={selectMode ? selectedIds.includes(item.id) : undefined}
            name={item.name}
            subcategory={item.subcategory}
            price={item.price}
            status={item.status}
            seasonsLabel={item.seasons.join(' · ')}
            gradientFrom={item.gradient[0]}
            gradientTo={item.gradient[1]}
            tileHeight={item.tileHeight}
            imageUri={item.imageUri}
            incomplete={item.incomplete}
            isDemo={item.isDemo}
            enterIndex={index}
          />
        </View>
      );
    },
    [onPressItem, onLongPressItem, selectMode, selectedIds],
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
        <View style={styles.titleActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="批量快速建档"
            onPress={() => router.push('/batch-add')}
            style={styles.filterBadge}
          >
            <Ionicons name="images-outline" size={20} color={colors.primary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="收纳箱子"
            onPress={() => router.push('/boxes')}
            style={styles.filterBadge}
          >
            <Ionicons name="cube-outline" size={20} color={colors.primary} />
          </Pressable>
          <View style={styles.filterBadge}>
            <Ionicons name="funnel-outline" size={20} color={colors.primary} />
          </View>
        </View>
      </View>

      {selectMode ? (
        <View style={styles.selectBar}>
          <Text style={styles.selectBarText}>
            已选 {selectedIds.length} 件
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={selectAllFiltered}
            style={styles.selectBarButton}
          >
            <Text style={styles.selectBarButtonText}>全选当前筛选</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={exitSelectMode}
            style={styles.selectBarButton}
          >
            <Text style={styles.selectBarButtonText}>取消</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.selectHint}>长按单品可以多选，批量改状态 / 季节 / 箱号</Text>
      )}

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
        {[ALL, ...categories].map((label) => (
          <Chip
            key={label}
            label={label}
            selected={category === label}
            onPress={onSelectCategory}
            variant="solid"
          />
        ))}
        <AddCategory
          placeholder="新类目名，如：配饰"
          onAdd={addCategory}
          onAdded={(name) => {
            setCategory(name);
            setSubcategory(ALL);
          }}
        />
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
        {category !== ALL ? (
          <AddCategory
            placeholder={`在「${category}」下加二级，如：帽子`}
            onAdd={(name) => addSubcategory(category, name)}
            onAdded={setSubcategory}
          />
        ) : null}
      </View>

      {incompleteCount > 0 || onlyIncomplete ? (
        <View style={styles.chipRow}>
          <Chip
            label={`待完善（${incompleteCount}）`}
            selected={onlyIncomplete}
            onPress={() => setOnlyIncomplete((prev) => !prev)}
            variant="soft"
          />
        </View>
      ) : null}

      <Text style={styles.countText}>{countText}</Text>
    </View>
  );

  const isEmpty = filtered.length === 0;
  const hasFilters =
    category !== ALL || subcategory !== ALL || query.trim() !== '' || onlyIncomplete;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {isEmpty ? (
        // 空衣橱/筛选无结果时独立渲染页头+空状态，不依赖 FlashList
        // masonry 的空组件（清空演示数据后衣橱 tab 空白就是栽在这里）
        <ScrollView style={styles.emptyScreen} contentContainerStyle={styles.emptyContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {header}
          <FadeInUp style={styles.empty}>
            <Floaty>
              <Ionicons
                name="shirt-outline"
                size={44}
                color={colors.primary}
              />
            </Floaty>
            <Text style={styles.emptyTitle}>
              {items.length === 0
                ? '衣橱还是空的，把第一件放进来吧'
                : '没有符合条件的单品'}
            </Text>
            <Text style={styles.emptyText}>
              {items.length === 0
                ? '可以一件件添加，也可以从相册批量导入一柜子照片。'
                : '换个筛选试试，或者添加一件新的。'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/add')}
              style={styles.emptyPrimary}
            >
              <Text style={styles.emptyPrimaryText}>添加单品</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/batch-add')}
              style={styles.emptySecondary}
            >
              <Text style={styles.emptySecondaryText}>批量导入照片</Text>
            </Pressable>
            {hasFilters && items.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={clearFilters}
                style={styles.emptySecondary}
              >
                <Text style={styles.emptySecondaryText}>清除筛选</Text>
              </Pressable>
            ) : null}
          </FadeInUp>
        </ScrollView>
      ) : (
        <FlashList
          data={filtered}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          extraData={`${selectMode}-${selectedIds.join(',')}`}
          numColumns={2}
          masonry
          ListHeaderComponent={header}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {selectMode ? (
        <View
          style={[
            styles.batchBar,
            { paddingBottom: Math.max(insets.bottom, 12) + 8 },
          ]}
        >
          {batchPanel === 'status' ? (
            <View style={styles.batchPanel}>
              <Text style={styles.batchPanelTitle}>
                把已选 {selectedIds.length} 件改为
              </Text>
              <View style={styles.chipRow}>
                {ALL_STATUSES.map((label) => (
                  <Chip
                    key={label}
                    label={label}
                    selected={false}
                    onPress={onBatchStatus}
                    variant="soft"
                  />
                ))}
              </View>
            </View>
          ) : null}

          {batchPanel === 'seasons' ? (
            <View style={styles.batchPanel}>
              <Text style={styles.batchPanelTitle}>
                把已选 {selectedIds.length} 件的季节设为
              </Text>
              <View style={styles.chipRow}>
                {ALL_SEASONS.map((label) => (
                  <Chip
                    key={label}
                    label={label}
                    selected={batchSeasons.includes(label)}
                    onPress={toggleBatchSeason}
                    variant="soft"
                  />
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={onApplyBatchSeasons}
                style={styles.batchApply}
              >
                <Text style={styles.batchApplyText}>
                  {batchBusy ? '修改中…' : '应用季节'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {batchPanel === 'box' ? (
            <View style={styles.batchPanel}>
              <Text style={styles.batchPanelTitle}>
                把已选 {selectedIds.length} 件收进箱子
              </Text>
              <TextInput
                value={batchBox}
                onChangeText={setBatchBox}
                placeholder="比如：衣柜顶层 2 号箱"
                placeholderTextColor={colors.textMuted}
                style={styles.batchBoxInput}
              />
              <Pressable
                accessibilityRole="button"
                onPress={onApplyBatchBox}
                style={styles.batchApply}
              >
                <Text style={styles.batchApplyText}>
                  {batchBusy ? '修改中…' : '收进这个箱子'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <View
            style={[
              styles.batchActions,
              selectedIds.length === 0 ? styles.batchActionsDisabled : null,
            ]}
            pointerEvents={selectedIds.length === 0 ? 'none' : 'auto'}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: batchPanel === 'status' }}
              onPress={() =>
                setBatchPanel(batchPanel === 'status' ? null : 'status')
              }
              style={[
                styles.batchAction,
                batchPanel === 'status' ? styles.batchActionOn : null,
              ]}
            >
              <Ionicons
                name="swap-horizontal-outline"
                size={19}
                color={batchPanel === 'status' ? '#FFFFFF' : colors.primary}
              />
              <Text
                style={[
                  styles.batchActionText,
                  batchPanel === 'status' ? styles.batchActionTextOn : null,
                ]}
              >
                改状态
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: batchPanel === 'seasons' }}
              onPress={() =>
                setBatchPanel(batchPanel === 'seasons' ? null : 'seasons')
              }
              style={[
                styles.batchAction,
                batchPanel === 'seasons' ? styles.batchActionOn : null,
              ]}
            >
              <Ionicons
                name="leaf-outline"
                size={19}
                color={batchPanel === 'seasons' ? '#FFFFFF' : colors.primary}
              />
              <Text
                style={[
                  styles.batchActionText,
                  batchPanel === 'seasons' ? styles.batchActionTextOn : null,
                ]}
              >
                改季节
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: batchPanel === 'box' }}
              onPress={() => setBatchPanel(batchPanel === 'box' ? null : 'box')}
              style={[
                styles.batchAction,
                batchPanel === 'box' ? styles.batchActionOn : null,
              ]}
            >
              <Ionicons
                name="cube-outline"
                size={19}
                color={batchPanel === 'box' ? '#FFFFFF' : colors.primary}
              />
              <Text
                style={[
                  styles.batchActionText,
                  batchPanel === 'box' ? styles.batchActionTextOn : null,
                ]}
              >
                改箱号
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="添加单品"
          onPress={() => router.push('/add')}
          style={({ pressed }) => [styles.fab, pressed ? styles.fabPressed : null]}
        >
          <Ionicons name="add" size={30} color="#FFFFFF" />
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // 底部留足 padding：FAB/批量栏悬浮在底部，最后一行卡片文字不能被遮挡
  listContent: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: 180,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  titleActions: { flexDirection: 'row', gap: 10 },
  filterBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectHint: { fontSize: 12, color: colors.textMuted, marginTop: 8 },
  selectBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.cardSmall,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 12,
  },
  selectBarText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDeep,
  },
  selectBarButton: {
    minHeight: 40,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBarButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primaryDeep,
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
  emptyScreen: { flex: 1 },
  emptyContent: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: 120,
  },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  emptyPrimary: {
    marginTop: 24,
    minHeight: 50,
    paddingHorizontal: 36,
    borderRadius: radius.input,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPrimaryText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  emptySecondary: {
    marginTop: 12,
    minHeight: 48,
    paddingHorizontal: 32,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySecondaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primaryDeep,
  },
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
  batchBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 12,
    ...makeSoftShadow(colors),
  },
  batchPanel: { marginBottom: 12 },
  batchPanelTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  batchBoxInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 48,
    paddingHorizontal: 18,
    fontSize: 15,
    color: colors.text,
    marginTop: 12,
  },
  batchApply: {
    backgroundColor: colors.primary,
    borderRadius: radius.input,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  batchApplyText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  batchActions: { flexDirection: 'row', gap: 10 },
  batchActionsDisabled: { opacity: 0.45 },
  batchAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.input,
    minHeight: 50,
  },
  batchActionOn: { backgroundColor: colors.primary },
  batchActionText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDeep,
  },
  batchActionTextOn: { color: '#FFFFFF' },
});
