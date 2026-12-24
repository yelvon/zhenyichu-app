import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWardrobe } from '../src/context/WardrobeContext';
import type { WardrobeItem } from '../src/data/demoItems';
import { todayLocalISO } from '../src/lib/dates';
import { groupWearLogByDate } from '../src/lib/wear';
import { radius, makeSoftShadow, spacing, type ThemeColors } from '../src/theme';
import { useTheme } from '../src/context/ThemeContext';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function isoOf(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/**
 * 穿搭日历：月视图看每天穿了什么，点日期看当天单品，
 * 可以给过去日期补记/撤销穿着记录。数据全来自 wear_log。
 */
export default function CalendarScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, outfits, wearLog, toggleWearOnDate } = useWardrobe();

  const today = todayLocalISO();
  const [viewYear, setViewYear] = useState(() =>
    Number(today.slice(0, 4)),
  );
  const [viewMonth, setViewMonth] = useState(() =>
    Number(today.slice(5, 7)),
  );
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [adding, setAdding] = useState(false);

  // 先按现存单品过滤，孤儿记录（已删单品残留）不计入日历
  const byDate = useMemo(() => {
    const existingIds = new Set(items.map((item) => item.id));
    return groupWearLogByDate(
      wearLog.filter((entry) => existingIds.has(entry.itemId)),
    );
  }, [wearLog, items]);

  const itemById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  const outfitNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const outfit of outfits) map.set(outfit.id, outfit.name);
    return map;
  }, [outfits]);

  // 月历格子：周一为一周开始，补齐前后空白
  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1);
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const leadingBlanks = (firstDay.getDay() + 6) % 7;
    const list: ({ day: number; iso: string } | null)[] = [];
    for (let i = 0; i < leadingBlanks; i += 1) list.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push({ day, iso: isoOf(viewYear, viewMonth, day) });
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [viewYear, viewMonth]);

  const monthPrefix = `${viewYear}-${pad(viewMonth)}-`;
  const monthWearDays = useMemo(
    () =>
      Array.from(byDate.keys()).filter((iso) => iso.startsWith(monthPrefix))
        .length,
    [byDate, monthPrefix],
  );

  const moveMonth = useCallback(
    (delta: number) => {
      const next = new Date(viewYear, viewMonth - 1 + delta, 1);
      const nextYear = next.getFullYear();
      const nextMonth = next.getMonth() + 1;
      setViewYear(nextYear);
      setViewMonth(nextMonth);
      // 切月后选中该月 1 日（切回本月选中今天），下方列表跟网格一致
      const isCurrentMonth =
        nextYear === Number(today.slice(0, 4)) &&
        nextMonth === Number(today.slice(5, 7));
      setSelectedDate(isCurrentMonth ? today : isoOf(nextYear, nextMonth, 1));
      setAdding(false);
    },
    [viewYear, viewMonth, today],
  );

  const goToday = useCallback(() => {
    setViewYear(Number(today.slice(0, 4)));
    setViewMonth(Number(today.slice(5, 7)));
    setSelectedDate(today);
  }, [today]);

  const selectedEntries = byDate.get(selectedDate) ?? [];
  // 当天单品去重（同一件可能单记+Look 各一条），组合名合并标注
  const selectedItems = useMemo(() => {
    const map = new Map<string, { item: WardrobeItem; outfitNames: string[] }>();
    for (const entry of selectedEntries) {
      const item = itemById.get(entry.itemId);
      if (!item) continue;
      const existing = map.get(item.id) ?? { item, outfitNames: [] };
      if (entry.outfitId) {
        const name = outfitNameById.get(entry.outfitId);
        if (name && !existing.outfitNames.includes(name)) {
          existing.outfitNames.push(name);
        }
      }
      map.set(item.id, existing);
    }
    return Array.from(map.values());
  }, [selectedEntries, itemById, outfitNameById]);

  const selectedItemIds = new Set(selectedItems.map((row) => row.item.id));
  const isFuture = selectedDate > today;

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
        <Text style={styles.headerTitle}>穿搭日历</Text>
        <Pressable
          accessibilityRole="button"
          onPress={goToday}
          style={styles.todayButton}
        >
          <Text style={styles.todayButtonText}>今天</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.monthHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="上个月"
            onPress={() => moveMonth(-1)}
            style={styles.monthNav}
          >
            <Ionicons name="chevron-back" size={22} color={colors.primary} />
          </Pressable>
          <View style={styles.monthTitleWrap}>
            <Text style={styles.monthTitle}>
              {viewYear} 年 {viewMonth} 月
            </Text>
            <Text style={styles.monthSubtitle}>
              本月穿搭 {monthWearDays} 天
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="下个月"
            onPress={() => moveMonth(1)}
            style={styles.monthNav}
          >
            <Ionicons
              name="chevron-forward"
              size={22}
              color={colors.primary}
            />
          </Pressable>
        </View>

        <View style={styles.weekdayRow}>
          {WEEKDAYS.map((label) => (
            <Text key={label} style={styles.weekdayText}>
              {label}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((cell, index) => {
            if (!cell) {
              return <View key={`blank-${index}`} style={styles.cell} />;
            }
            const entries = byDate.get(cell.iso) ?? [];
            const firstItem =
              entries.length > 0
                ? itemById.get(entries[0].itemId)
                : undefined;
            const isToday = cell.iso === today;
            const isSelected = cell.iso === selectedDate;
            return (
              <Pressable
                key={cell.iso}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  setSelectedDate(cell.iso);
                  setAdding(false);
                }}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.cellInner,
                    isSelected ? styles.cellSelected : null,
                    isToday && !isSelected ? styles.cellToday : null,
                  ]}
                >
                  {firstItem?.imageUri ? (
                    <Image
                      source={{ uri: firstItem.imageUri }}
                      style={styles.cellThumb}
                      contentFit="cover"
                    />
                  ) : firstItem ? (
                    <LinearGradient
                      colors={[firstItem.gradient[0], firstItem.gradient[1]]}
                      style={styles.cellThumb}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.cellDay,
                      firstItem ? styles.cellDayOnThumb : null,
                      isSelected ? styles.cellDaySelected : null,
                    ]}
                  >
                    {cell.day}
                  </Text>
                  {entries.length > 0 ? (
                    <View
                      style={[
                        styles.cellDot,
                        isSelected ? styles.cellDotSelected : null,
                      ]}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>
          {selectedDate}
          {selectedDate === today ? '（今天）' : ''}穿了什么
        </Text>

        {selectedItems.length === 0 ? (
          <Text style={styles.emptyText}>
            {isFuture
              ? '这一天还没到呢。'
              : '这一天还没有穿着记录，可以在下面补记。'}
          </Text>
        ) : (
          selectedItems.map(({ item, outfitNames }) => (
            <View key={item.id} style={styles.dayRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/item/[id]',
                    params: { id: item.id },
                  })
                }
                style={({ pressed }) => [
                  styles.dayRowMain,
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
                <View style={styles.dayTextWrap}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {item.category} · {item.subcategory}
                    {outfitNames.length > 0
                      ? ` · 组合「${outfitNames.join('」「')}」`
                      : ''}
                  </Text>
                </View>
              </Pressable>
              {!isFuture ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`撤销${item.name}这天的记录`}
                  onPress={() => toggleWearOnDate(item.id, selectedDate)}
                  style={styles.removeButton}
                >
                  <Ionicons
                    name="close-circle-outline"
                    size={22}
                    color={colors.textMuted}
                  />
                </Pressable>
              ) : null}
            </View>
          ))
        )}

        {!isFuture ? (
          adding ? (
            <View style={styles.addCard}>
              <Text style={styles.addTitle}>
                给 {selectedDate} 补记单品（点选即记上）
              </Text>
              <View style={styles.pickWrap}>
                {items
                  .filter((item) => !selectedItemIds.has(item.id))
                  .map((item) => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() => toggleWearOnDate(item.id, selectedDate)}
                      style={({ pressed }) => [
                        styles.pickChip,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <Ionicons
                        name="add"
                        size={14}
                        color={colors.primaryDeep}
                      />
                      <Text style={styles.pickChipText}>{item.name}</Text>
                    </Pressable>
                  ))}
              </View>
              {items.length === 0 ? (
                <Text style={styles.emptyText}>
                  衣橱里还没有单品，先去添加几件再来补记吧。
                </Text>
              ) : items.length === selectedItemIds.size ? (
                <Text style={styles.emptyText}>
                  衣橱里的单品这一天都记上啦。
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => setAdding(false)}
                style={styles.addDoneButton}
              >
                <Text style={styles.addDoneText}>补记完成</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setAdding(true)}
              style={({ pressed }) => [
                styles.addButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Ionicons name="add" size={19} color={colors.primary} />
              <Text style={styles.addButtonText}>补记这一天的穿搭</Text>
            </Pressable>
          )
        ) : null}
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
  todayButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  todayButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  content: { paddingHorizontal: spacing.screenHorizontal },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  monthNav: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitleWrap: { alignItems: 'center' },
  monthTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  monthSubtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
  weekdayRow: { flexDirection: 'row', marginTop: 16 },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    color: colors.textMuted,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  cell: { width: `${100 / 7}%`, padding: 2 },
  cellInner: {
    aspectRatio: 0.82,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.primarySofter,
  },
  cellSelected: {
    borderWidth: 2,
    borderColor: colors.primary,
  },
  cellToday: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  cellThumb: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.55,
  },
  cellDay: { fontSize: 15, fontWeight: '600', color: colors.text },
  cellDayOnThumb: { color: colors.text },
  cellDaySelected: { color: colors.primaryDeep, fontWeight: '800' },
  cellDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginTop: 3,
  },
  cellDotSelected: { backgroundColor: colors.primaryDeep },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sectionGap,
    marginBottom: 12,
  },
  emptyText: { fontSize: 14, color: colors.textSecondary, lineHeight: 21 },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 10,
    ...makeSoftShadow(colors),
  },
  dayRowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 48, height: 58, borderRadius: 10 },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  thumbText: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
  },
  dayTextWrap: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: '600', color: colors.text },
  itemMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
  removeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.input,
    minHeight: 50,
    marginTop: 14,
  },
  addButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDeep,
  },
  addCard: {
    backgroundColor: colors.primarySofter,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 14,
  },
  addTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  pickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.chip,
    minHeight: 40,
    paddingHorizontal: 14,
  },
  pickChipText: { fontSize: 14, color: colors.text },
  addDoneButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.input,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  addDoneText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  pressed: { opacity: 0.75 },
});
