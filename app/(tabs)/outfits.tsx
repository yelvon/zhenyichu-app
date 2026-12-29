import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWardrobe } from '../../src/context/WardrobeContext';
import { FadeInUp, PopOnChange } from '../../src/components/motion';
import type { Outfit, WardrobeItem } from '../../src/data/demoItems';
import { isOutfitWornToday } from '../../src/lib/wear';
import { radius, makeSoftShadow, spacing, type ThemeColors } from '../../src/theme';
import { useTheme } from '../../src/context/ThemeContext';

/**
 * 穿搭页：已保存组合（Look）列表 + 新建组合（多选单品组一套、起名保存）。
 * 数据存本机 SQLite，不联网。
 */
export default function OutfitsScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, outfits, wearLog, addOutfit, deleteOutfit, toggleOutfitWearToday } =
    useWardrobe();

  const [name, setName] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const { preselectId } = useLocalSearchParams<{ preselectId?: string }>();
  useEffect(() => {
    if (preselectId && items.some((item) => item.id === preselectId)) {
      setSelectedIds([preselectId]);
      setCreating(true);
    }
  }, [preselectId, items]);

  const itemById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  const toggleItem = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id],
    );
  }, []);

  const saveOutfit = useCallback(async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('还差一个名字', '给这套穿搭起个名字吧，比如「周一通勤」。');
      return;
    }
    if (selectedIds.length === 0) {
      Alert.alert('还没选单品', '点选几件单品组一套，再保存吧。');
      return;
    }
    await addOutfit(trimmed, selectedIds);
    setName('');
    setSelectedIds([]);
    setCreating(false);
  }, [name, selectedIds, addOutfit]);

  const confirmDelete = useCallback(
    (outfit: Outfit) => {
      Alert.alert('删除这套穿搭？', `「${outfit.name}」会被删掉，单品本身会保留。`, [
        { text: '再想想', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => deleteOutfit(outfit.id),
        },
      ]);
    },
    [deleteOutfit],
  );

  const renderOutfit = useCallback(
    ({ item: outfit }: { item: Outfit }) => {
      const members = outfit.itemIds
        .map((itemId) => itemById.get(itemId))
        .filter((entry): entry is WardrobeItem => Boolean(entry));
      const wornToday = isOutfitWornToday(wearLog, outfit.id);
      return (
        <View style={styles.outfitCard}>
          <View style={styles.outfitHeader}>
            <Text style={styles.outfitName}>{outfit.name}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`删除${outfit.name}`}
              onPress={() => confirmDelete(outfit)}
              style={styles.deleteButton}
            >
              <Ionicons name="trash-outline" size={19} color={colors.textMuted} />
            </Pressable>
          </View>
          <View style={styles.thumbRow}>
            {members.slice(0, 5).map((member) =>
              member.imageUri ? (
                <Image
                  key={member.id}
                  source={{ uri: member.imageUri }}
                  style={styles.thumb}
                  contentFit="cover"
                />
              ) : (
                <LinearGradient
                  key={member.id}
                  colors={[member.gradient[0], member.gradient[1]]}
                  style={[styles.thumb, styles.thumbPlaceholder]}
                >
                  <Text style={styles.thumbText}>{member.subcategory}</Text>
                </LinearGradient>
              ),
            )}
          </View>
          <Text style={styles.outfitItems}>
            {members.map((member) => member.name).join(' · ') ||
              '这套组合里的单品已不在衣橱里啦'}
          </Text>
          {members.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: wornToday }}
              onPress={() => toggleOutfitWearToday(outfit)}
              style={({ pressed }) => [
                styles.wearButton,
                wornToday ? styles.wearButtonDone : null,
                pressed ? styles.pressed : null,
              ]}
            >
              <PopOnChange trigger={wornToday}>
                <Ionicons
                  name={wornToday ? 'heart' : 'heart-outline'}
                  size={18}
                  color={wornToday ? '#FFFFFF' : colors.primary}
                />
              </PopOnChange>
              <Text
                style={[
                  styles.wearButtonText,
                  wornToday ? styles.wearButtonTextDone : null,
                ]}
              >
                {wornToday ? '今天已穿 ✓ 点一下撤销' : '今天穿了这套'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      );
    },
    [itemById, confirmDelete, wearLog, toggleOutfitWearToday, styles, colors],
  );

  const keyExtractor = useCallback((outfit: Outfit) => outfit.id, []);

  const header = (
    <View>
      <View style={styles.titleRow}>
        <View style={styles.titleTextWrap}>
          <Text style={styles.title}>穿搭</Text>
          <Text style={styles.subtitle}>把喜欢的单品组一套，早上不用再纠结</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="穿搭日历"
          onPress={() => router.push('/calendar')}
          style={styles.calendarBadge}
        >
          <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        </Pressable>
      </View>

      {creating ? (
        <View style={styles.createCard}>
          <Text style={styles.createTitle}>新建组合</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="比如：周一通勤"
            placeholderTextColor={colors.textMuted}
            style={styles.nameField}
          />
          <Text style={styles.createHint}>
            点选单品加入这套（已选 {selectedIds.length} 件）
          </Text>
          <View style={styles.pickWrap}>
            {items.map((item) => {
              const selected = selectedIds.includes(item.id);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => toggleItem(item.id)}
                  style={({ pressed }) => [
                    styles.pickChip,
                    selected ? styles.pickChipSelected : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  {selected ? (
                    <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                  ) : null}
                  <Text
                    style={[
                      styles.pickChipText,
                      selected ? styles.pickChipTextSelected : null,
                    ]}
                  >
                    {item.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {items.length === 0 ? (
            <Text style={styles.createHint}>衣橱里还没有单品，先去添加几件吧。</Text>
          ) : null}
          <View style={styles.createActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setCreating(false)}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelText}>取消</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={saveOutfit} style={styles.saveWrap}>
              <LinearGradient
                colors={colors.gradientButton}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveButton}
              >
                <Text style={styles.saveButtonText}>保存这套</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setCreating(true)}
          style={({ pressed }) => [styles.newButton, pressed ? styles.pressed : null]}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.newButtonText}>新建穿搭组合</Text>
        </Pressable>
      )}

      <Text style={styles.sectionTitle}>我的组合（{outfits.length}）</Text>
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <FlashList
        data={outfits}
        renderItem={renderOutfit}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <FadeInUp style={styles.empty}>
            <Text style={styles.emptyTitle}>还没有组合</Text>
            <Text style={styles.emptyText}>
              点上面的按钮，把几件单品组一套保存下来，首页「今日穿搭」会优先展示它。
            </Text>
          </FadeInUp>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  listContent: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: 32,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  titleTextWrap: { flex: 1 },
  calendarBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  title: { fontSize: 26, fontWeight: '700', color: colors.text, marginTop: 12 },
  subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 6 },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radius.input,
    minHeight: 50,
    marginTop: 18,
    ...makeSoftShadow(colors),
  },
  newButtonText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  pressed: { opacity: 0.8 },
  createCard: {
    backgroundColor: colors.primarySofter,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 18,
  },
  createTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  nameField: {
    backgroundColor: colors.background,
    borderRadius: radius.input,
    minHeight: 48,
    paddingHorizontal: 18,
    fontSize: 15,
    color: colors.text,
    marginTop: 12,
  },
  createHint: { fontSize: 13, color: colors.textSecondary, marginTop: 14 },
  pickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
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
  pickChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pickChipText: { fontSize: 14, color: colors.text },
  pickChipTextSelected: { color: '#FFFFFF', fontWeight: '600' },
  createActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
  },
  cancelButton: {
    minHeight: 50,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 15, color: colors.textSecondary },
  saveWrap: { flex: 1 },
  saveButton: {
    borderRadius: radius.input,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sectionGap,
    marginBottom: 12,
  },
  outfitCard: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 16,
    marginBottom: 12,
    ...makeSoftShadow(colors),
  },
  outfitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  outfitName: { fontSize: 17, fontWeight: '700', color: colors.text },
  deleteButton: {
    width: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  thumbRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  thumb: { width: 56, height: 68, borderRadius: 12 },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  thumbText: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
  wearButton: {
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
  wearButtonDone: { backgroundColor: colors.primary },
  wearButtonText: { fontSize: 15, fontWeight: '700', color: colors.primaryDeep },
  wearButtonTextDone: { color: '#FFFFFF' },
  outfitItems: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 12,
    lineHeight: 20,
  },
  empty: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.text },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
});
