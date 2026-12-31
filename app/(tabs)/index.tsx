import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ItemCard } from '../../src/components/ItemCard';
import { AnimatedNumber, FadeInUp } from '../../src/components/motion';
import { useWardrobe } from '../../src/context/WardrobeContext';
import {
  RETURN_STATUSES,
  type WardrobeItem,
} from '../../src/data/demoItems';
import { daysUntilISO } from '../../src/lib/dates';
import { radius, makeSoftShadow, spacing, type ThemeColors } from '../../src/theme';
import { Image } from 'expo-image';
import { useTheme, useThemeSelection } from '../../src/context/ThemeContext';
import { CATEGORY_IMAGES, STYLE_ASSETS } from '../../src/styleAssets';

const CATEGORY_UNITS: Record<string, string> = {
  服装: '件',
  鞋子: '双',
  包包: '个',
  首饰: '件',
};

export default function HomeScreen() {
  const colors = useTheme();
  const { themeId } = useThemeSelection();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    items, outfits, categories, wearLog, clearDemoItems,
    lastBackupAt, backupReminderDismissed, dismissBackupReminder,
    checklistHidden, setChecklistHidden,
  } = useWardrobe();
  const demoCount = items.filter((item) => item.isDemo).length;
  const realItems = items.filter((item) => !item.isDemo);
  const checklistSteps = [
    { label: '添加第一件单品', done: realItems.length > 0, go: () => router.push('/add') },
    {
      label: '记录今天穿了',
      done: wearLog.some((e) => realItems.some((i) => i.id === e.itemId)),
      go: () => router.push('/(tabs)/wardrobe'),
    },
    { label: '建一个搭配组合', done: outfits.length > 0, go: () => router.push('/(tabs)/outfits') },
  ];
  const showChecklist =
    demoCount === 0 && !checklistHidden && !checklistSteps.every((s) => s.done);
  const showBackupReminder =
    realItems.length >= 10 && lastBackupAt === null && !backupReminderDismissed;
  const confirmClearDemo = useCallback(() => {
    Alert.alert(
      '清空示例衣橱？',
      `只删 ${demoCount} 件示例单品，你自己添加的都会保留，重启也不会再出现。这个操作不能撤销。`,
      [
        { text: '再想想', style: 'cancel' },
        { text: '一键清空', style: 'destructive', onPress: () => void clearDemoItems() },
      ],
    );
  }, [demoCount, clearDemoItems]);
  const [outfitIndex, setOutfitIndex] = useState(0);

  // 取回提醒：送洗/维修/借出且预计取回日在 3 天内（含已逾期）
  const dueReminders = useMemo(() => {
    return items
      .filter((item) => RETURN_STATUSES.includes(item.status))
      .map((item) => ({ item, inDays: daysUntilISO(item.expectedReturn) }))
      .filter(
        (entry): entry is { item: WardrobeItem; inDays: number } =>
          entry.inDays !== null && entry.inDays <= 3,
      )
      .sort((a, b) => a.inDays - b.inDays);
  }, [items]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [items]);

  // 今日穿搭：只展示用户自己保存的组合；没有组合时显示引导，
  // 不再轮换演示文案（清空演示数据后首页还像没清干净）
  const savedOutfit =
    outfits.length > 0 ? outfits[outfitIndex % outfits.length] : undefined;
  const outfit = savedOutfit
    ? {
        title: savedOutfit.name,
        items:
          savedOutfit.itemIds
            .map((itemId) => items.find((item) => item.id === itemId)?.name)
            .filter(Boolean)
            .join(' · ') || '这套组合里的单品已不在衣橱里啦',
      }
    : null;

  const hour = new Date().getHours();
  const greeting =
    hour < 6
      ? '夜深了，今天穿什么？'
      : hour < 12
        ? '早上好，今天穿什么？'
        : hour < 18
          ? '下午好，今天穿什么？'
          : '晚上好，今天穿什么？';

  const goCategory = useCallback(
    (category: string) => {
      router.push({ pathname: '/(tabs)/wardrobe', params: { category } });
    },
    [router],
  );

  // 列表回调提到列表根部一份（list-performance-callbacks），renderItem 用 useCallback 稳定引用
  const onPressItem = useCallback(
    (id: string) => {
      router.push({ pathname: '/item/[id]', params: { id } });
    },
    [router],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: WardrobeItem; index: number }) => {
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
            incomplete={item.incomplete}
            isDemo={item.isDemo}
            enterIndex={index}
          />
        </View>
      );
    },
    [onPressItem],
  );

  const keyExtractor = useCallback((item: WardrobeItem) => item.id, []);

  const header = (
    <View>
      <View style={styles.brandBar}>
        <View>
          <Text style={styles.brandName}>倩衣间</Text>
          <Text style={styles.brandSub}>QIAN YI JIAN · 女性衣橱管理</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="添加单品" onPress={() => router.push('/add')} style={styles.brandAdd}>
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </Pressable>
      </View>
      <Text style={styles.greeting}>{greeting}</Text>

      {demoCount > 0 ? (
        <View style={styles.demoBanner}>
          <Text style={styles.demoBannerText}>
            正在看示例衣橱（{demoCount}件），这些不是你的衣服
          </Text>
          <Pressable accessibilityRole="button" onPress={confirmClearDemo} style={styles.demoBannerButton}>
            <Text style={styles.demoBannerButtonText}>一键清空，开始添加我的</Text>
          </Pressable>
        </View>
      ) : null}

      {showChecklist ? (
        <View style={styles.checklistCard}>
          <View style={styles.checklistHeader}>
            <Text style={styles.checklistTitle}>三步用起来</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="关闭清单" onPress={() => setChecklistHidden(true)}>
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
          {checklistSteps.map((step, index) => (
            <Pressable key={step.label} accessibilityRole="button" onPress={step.go} style={styles.checklistRow}>
              <Ionicons
                name={step.done ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={step.done ? colors.primary : colors.textMuted}
              />
              <Text style={[styles.checklistLabel, step.done ? styles.checklistDone : null]}>
                {index + 1}. {step.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {showBackupReminder ? (
        <View style={styles.backupCard}>
          <Text style={styles.backupText}>
            已经有 {realItems.length} 件自己的单品啦，数据只在这台手机上，导出一份备份更安心。
          </Text>
          <View style={styles.backupActions}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/profile')} style={styles.demoBannerButton}>
              <Text style={styles.demoBannerButtonText}>去导出备份</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={dismissBackupReminder}>
              <Text style={styles.backupDismiss}>知道了</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="search"
        onPress={() => goCategory('服装')}
        style={({ pressed }) => [styles.searchPill, pressed ? styles.pressed : null]}
      >
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <Text style={styles.searchPlaceholder}>搜索衣服、鞋包、首饰</Text>
      </Pressable>

      <LinearGradient
        colors={colors.gradientHero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <Image source={STYLE_ASSETS[themeId].hero} style={styles.heroImage} contentFit="cover" transition={200} />
        {outfit ? (
          <FadeInUp key={outfitIndex}>
            <View style={styles.heroTopRow}>
              <Text style={styles.heroTitle}>{outfit.title}</Text>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>今日精选</Text>
              </View>
            </View>
            <Text style={styles.heroItems}>{outfit.items}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setOutfitIndex((i) => i + 1)}
              style={({ pressed }) => [styles.heroButton, pressed ? styles.pressed : null]}
            >
              <Ionicons name="refresh-outline" size={15} color="#FFFFFF" />
              <Text style={styles.heroButtonText}>换一套</Text>
            </Pressable>
          </FadeInUp>
        ) : (
          <>
            <Text style={styles.heroTitle}>
              {items.length === 0 ? '先把衣服放进衣橱吧' : '还没有穿搭组合'}
            </Text>
            <Text style={styles.heroItems}>
              {items.length === 0
                ? '添加第一件单品，或者从相册批量导入一柜子照片，之后就能组穿搭、记穿着啦。'
                : '把常穿的几件组一套 Look，以后点一下就能记「今天穿了」。'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push(items.length === 0 ? '/add' : '/(tabs)/outfits')
              }
              style={({ pressed }) => [styles.heroButton, pressed ? styles.pressed : null]}
            >
              <Ionicons name="add" size={15} color="#FFFFFF" />
              <Text style={styles.heroButtonText}>
                {items.length === 0 ? '添加单品' : '去组一套'}
              </Text>
            </Pressable>
          </>
        )}
      </LinearGradient>

      {dueReminders.length > 0 ? (
        <View style={styles.reminderCard}>
          <View style={styles.reminderHeader}>
            <Ionicons
              name="notifications-outline"
              size={19}
              color={colors.primaryDeep}
            />
            <Text style={styles.reminderTitle}>
              取回提醒（{dueReminders.length}）
            </Text>
          </View>
          {dueReminders.map(({ item, inDays }) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={() => onPressItem(item.id)}
              style={({ pressed }) => [
                styles.reminderRow,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.reminderName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text
                style={[
                  styles.reminderDue,
                  inDays < 0 ? styles.reminderOverdue : null,
                ]}
              >
                {item.status}
                {item.status === '借出' && item.lentTo
                  ? `给${item.lentTo}`
                  : ''}
                {' · '}
                {inDays < 0
                  ? `已逾期 ${-inDays} 天`
                  : inDays === 0
                    ? '今天取回'
                    : `${inDays} 天后取回`}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={styles.categoryGrid}>
        {categories.slice(0, 4).map((category) => (
          <Pressable key={category} accessibilityRole="button" onPress={() => goCategory(category)}
            style={({ pressed }) => [styles.categoryBlock, pressed ? styles.pressed : null]}>
            {CATEGORY_IMAGES[themeId][category] ? (
              <Image source={CATEGORY_IMAGES[themeId][category]} style={styles.categoryImage} contentFit="cover" transition={200} />
            ) : (
              <View style={[styles.categoryImage, styles.categoryColorCard]} />
            )}
            <Text style={styles.categoryName}>{category}</Text>
            <AnimatedNumber
              value={counts.get(category) ?? 0}
              suffix={CATEGORY_UNITS[category] ?? '件'}
              style={styles.categoryCount}
            />
          </Pressable>
        ))}
      </View>
      {categories.length > 4 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {categories.slice(4).map((category) => (
            <Pressable key={category} accessibilityRole="button" onPress={() => goCategory(category)}
              style={({ pressed }) => [styles.categoryChip, pressed ? styles.pressed : null]}>
              <Text style={styles.categoryName}>{category}</Text>
              <Text style={styles.categoryCount}>{counts.get(category) ?? 0}{CATEGORY_UNITS[category] ?? '件'}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>我的单品</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)/wardrobe')}
        >
          <Text style={styles.sectionLink}>查看全部 ›</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <FlashList
        data={items}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        numColumns={2}
        masonry
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  listContent: { paddingHorizontal: spacing.screenHorizontal, paddingBottom: 24 },
  brandBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  brandName: { fontSize: 28, fontWeight: '700', color: colors.text, letterSpacing: 2 },
  brandSub: { fontSize: 11, color: colors.accent, letterSpacing: 2, marginTop: 2 },
  brandAdd: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandRed, alignItems: 'center', justifyContent: 'center' },
  greeting: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginTop: 16,
  },
  subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 6 },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 44,
    paddingHorizontal: 16,
    marginTop: 16,
    alignSelf: 'stretch',
  },
  searchPlaceholder: { fontSize: 14, color: colors.textMuted },
  pressed: { opacity: 0.75 },
  heroImage: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '46%', borderTopRightRadius: radius.card, borderBottomRightRadius: radius.card },
  hero: {
    overflow: 'hidden',
    borderRadius: radius.card,
    padding: 18,
    marginTop: 18,
    minHeight: 170,
    ...makeSoftShadow(colors),
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  heroBadge: {
    backgroundColor: colors.brandRed,
    borderRadius: radius.chip,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  heroBadgeText: { fontSize: 11, color: '#FFFFFF' },
  heroItems: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 12,
    lineHeight: 21,
    maxWidth: '52%',
  },
  heroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.brandRed,
    borderRadius: radius.chip,
    paddingHorizontal: 16,
    minHeight: 36,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginTop: 14,
  },
  heroButtonText: { fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
  reminderCard: {
    backgroundColor: colors.primarySofter,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 16,
  },
  reminderHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reminderTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 12,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  reminderName: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  reminderDue: { fontSize: 13, color: colors.textSecondary },
  reminderOverdue: { color: '#C93A4B', fontWeight: '700' },
  categoryGrid: { flexDirection: 'row', gap: 10, marginTop: spacing.sectionGap },
  categoryRow: { flexDirection: 'row', gap: 10, marginTop: 10, paddingRight: 4 },
  categoryBlock: {
    flex: 1,
    backgroundColor: colors.primarySofter,
    borderRadius: radius.cardSmall,
    alignItems: 'center',
    paddingBottom: 10,
    gap: 3,
    overflow: 'hidden',
  },
  categoryImage: { width: '100%', aspectRatio: 0.95, marginBottom: 6 },
  categoryColorCard: { backgroundColor: colors.primarySoft },
  categoryChip: {
    backgroundColor: colors.primarySoft, borderRadius: radius.cardSmall,
    alignItems: 'center', paddingVertical: 12, paddingHorizontal: 18, gap: 3,
  },
  categoryName: { fontSize: 15, fontWeight: '600', color: colors.text },
  categoryCount: { fontSize: 12, color: colors.textSecondary },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sectionGap,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  sectionLink: { fontSize: 14, color: colors.primaryDeep },
  cardWrap: { paddingHorizontal: 5 },
  demoBanner: { backgroundColor: colors.primarySofter, borderRadius: radius.card, padding: 16, marginTop: 16, gap: 12 },
  demoBannerText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  demoBannerButton: { backgroundColor: colors.primary, borderRadius: radius.chip, paddingHorizontal: 16, minHeight: 38, alignSelf: 'flex-start', justifyContent: 'center' },
  demoBannerButtonText: { fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
  checklistCard: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, marginTop: 16, ...makeSoftShadow(colors) },
  checklistHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  checklistTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  checklistRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  checklistLabel: { fontSize: 15, color: colors.text },
  checklistDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  backupCard: { backgroundColor: colors.primarySofter, borderRadius: radius.card, padding: 16, marginTop: 16, gap: 12 },
  backupText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  backupActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  backupDismiss: { fontSize: 14, color: colors.textSecondary },
});
