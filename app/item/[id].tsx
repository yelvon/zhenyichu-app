import { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../../src/components/Chip';
import { PopOnChange } from '../../src/components/motion';
import { ExpectedReturnField } from '../../src/components/ExpectedReturnField';
import { useWardrobe } from '../../src/context/WardrobeContext';
import {
  ALL_STATUSES,
  RETURN_STATUSES,
  type ItemStatus,
} from '../../src/data/demoItems';
import { daysUntilISO, isValidISODate } from '../../src/lib/dates';
import { getWearStats } from '../../src/lib/wear';
import { radius, makeSoftShadow, spacing, type ThemeColors } from '../../src/theme';
import { useTheme } from '../../src/context/ThemeContext';

/** 单品详情：大图、全部字段、状态切换、编辑入口、删除（二次确认） */
export default function ItemDetailScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    items,
    wearLog,
    documents,
    updateItem,
    deleteItem,
    duplicateItem,
    toggleWearToday,
    loading,
  } =
    useWardrobe();

  const item = items.find((entry) => entry.id === id);

  const [status, setStatus] = useState<ItemStatus>('在家');
  const [storageBox, setStorageBox] = useState('');
  const [lentTo, setLentTo] = useState('');
  const [expectedReturn, setExpectedReturn] = useState('');
  const [duplicating, setDuplicating] = useState(false);

  // 同步本地表单：切换单品、或从编辑页保存回来（updatedAt 变化）时刷新；
  // 在本页点选状态 chip 不改 item，不会被覆盖
  const lastSyncedRef = useRef<string>('');
  useEffect(() => {
    if (!item) return;
    const syncKey = `${item.id}:${item.updatedAt ?? 0}`;
    if (lastSyncedRef.current === syncKey) return;
    lastSyncedRef.current = syncKey;
    setStatus(item.status);
    setStorageBox(item.storageBox ?? '');
    setLentTo(item.lentTo ?? '');
    setExpectedReturn(item.expectedReturn ?? '');
  }, [item]);

  const saveStatus = useCallback(async () => {
    if (!item) return;
    const trimmedReturn = expectedReturn.trim();
    if (
      RETURN_STATUSES.includes(status) &&
      trimmedReturn &&
      !isValidISODate(trimmedReturn)
    ) {
      Alert.alert(
        '日期格式不对',
        '预计取回日请填成 2026-12-31 这样的格式，或者点上面的快捷选项。',
      );
      return;
    }
    await updateItem({
      ...item,
      status,
      storageBox: status === '换季收纳' ? storageBox.trim() || undefined : undefined,
      lentTo: status === '借出' ? lentTo.trim() || undefined : undefined,
      expectedReturn: RETURN_STATUSES.includes(status)
        ? trimmedReturn || undefined
        : undefined,
    });
    Alert.alert('已保存', `状态已更新为「${status}」。`);
  }, [item, status, storageBox, lentTo, expectedReturn, updateItem]);

  const onDuplicate = useCallback(async () => {
    if (!item || duplicating) return;
    setDuplicating(true);
    try {
      const newId = await duplicateItem(item.id);
      if (!newId) return;
      // 直接跳到副本的编辑页，改颜色/名称保存即可
      router.replace({
        pathname: '/item/edit/[id]',
        params: { id: newId },
      });
    } catch {
      Alert.alert('复制没成功', '这件单品没能复制，再试一次吧。');
    } finally {
      setDuplicating(false);
    }
  }, [item, duplicating, duplicateItem, router]);

  const confirmDelete = useCallback(() => {
    if (!item) return;
    Alert.alert(
      '删除这件单品？',
      `「${item.name}」和它的照片会从这台手机上删掉，穿搭组合里也会移除${documents.filter((doc) => doc.itemId === item.id).length > 0 ? `，保险箱里它的 ${documents.filter((doc) => doc.itemId === item.id).length} 份凭证也会一起删掉` : ''}。这个操作不能撤销。`,
      [
        { text: '再想想', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            await deleteItem(item.id);
            router.back();
          },
        },
      ],
    );
  }, [item, deleteItem, router, documents]);

  if (!item) {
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
          <Text style={styles.headerTitle}>单品详情</Text>
          <View style={styles.backButton} />
        </View>
        <Text style={styles.emptyText}>
          {loading ? '正在打开衣橱…' : '这件单品已经不在衣橱里啦。'}
        </Text>
      </View>
    );
  }

  const wearStats = getWearStats(wearLog, item.id);
  const returnInDays = daysUntilISO(item.expectedReturn);
  const returnLabel =
    item.expectedReturn && returnInDays !== null
      ? returnInDays < 0
        ? `${item.expectedReturn}（已逾期 ${-returnInDays} 天）`
        : returnInDays === 0
          ? `${item.expectedReturn}（今天）`
          : `${item.expectedReturn}（${returnInDays} 天后）`
      : undefined;

  const fields: { label: string; value?: string }[] = [
    { label: '类目', value: `${item.category} · ${item.subcategory}` },
    { label: '颜色', value: item.colorName },
    { label: '季节', value: item.seasons.join(' · ') },
    { label: '购入价格', value: item.price > 0 ? `¥${item.price}` : undefined },
    { label: '品牌', value: item.brand },
    { label: '购入日期', value: item.purchaseDate },
    { label: '材质', value: item.material },
    { label: '当前状态', value: item.status },
    {
      label: '收纳箱号',
      value: item.status === '换季收纳' ? item.storageBox : undefined,
    },
    { label: '借给谁', value: item.status === '借出' ? item.lentTo : undefined },
    { label: '状态起始', value: item.statusSince },
    {
      label: '预计取回',
      value: RETURN_STATUSES.includes(item.status) ? returnLabel : undefined,
    },
    {
      label: '穿着记录',
      value:
        wearStats.wearDays > 0
          ? `穿过 ${wearStats.wearDays} 天 · 上次 ${wearStats.lastWornDate}`
          : '还没记录过',
    },
    { label: '备注', value: item.note },
  ];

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
        <Text style={styles.headerTitle}>单品详情</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: '/item/edit/[id]', params: { id: item.id } })
          }
          style={styles.editButton}
        >
          <Text style={styles.editText}>编辑</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {item.imageUri ? (
          <Image
            source={{ uri: item.imageUri }}
            style={styles.hero}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <LinearGradient
            colors={[item.gradient[0], item.gradient[1]]}
            style={[styles.hero, styles.heroPlaceholder]}
          >
            <Text style={styles.heroPlaceholderText}>{item.subcategory}</Text>
          </LinearGradient>
        )}

        {item.incomplete ? (
          <View style={styles.incompleteBanner}>
            <Ionicons
              name="sparkles-outline"
              size={18}
              color={colors.primaryDeep}
            />
            <Text style={styles.incompleteBannerText}>
              这件是待完善单品，点右上角「编辑」把名称改成真实名字保存后，标记会自动去掉。
            </Text>
          </View>
        ) : null}

        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.meta}>
          {item.category} · {item.subcategory}
          {item.price > 0 ? ` · ¥${item.price}` : ''}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: wearStats.wornToday }}
          onPress={() => toggleWearToday(item.id)}
          style={({ pressed }) => [
            styles.wearButton,
            wearStats.wornToday ? styles.wearButtonDone : null,
            pressed ? styles.pressed : null,
          ]}
        >
          <PopOnChange trigger={wearStats.wornToday}>
            <Ionicons
              name={wearStats.wornToday ? 'heart' : 'heart-outline'}
              size={20}
              color={wearStats.wornToday ? '#FFFFFF' : colors.primary}
            />
          </PopOnChange>
          <Text
            style={[
              styles.wearButtonText,
              wearStats.wornToday ? styles.wearButtonTextDone : null,
            ]}
          >
            {wearStats.wornToday ? '今天已穿 ✓ 点一下撤销' : '今天穿了'}
          </Text>
        </Pressable>

        {item.category === '首饰' ? (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: '/vault', params: { itemId: item.id } })
            }
            style={({ pressed }) => [
              styles.vaultButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color={colors.primary}
            />
            <Text style={styles.vaultButtonText}>
              首饰保险箱 ·{' '}
              {documents.filter((doc) => doc.itemId === item.id).length}{' '}
              份凭证（查看需解锁）
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.fieldCard}>
          {fields
            .filter((field) => field.value)
            .map((field) => (
              <View key={field.label} style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <Text style={styles.fieldValue}>{field.value}</Text>
              </View>
            ))}
        </View>

        <Text style={styles.sectionTitle}>存放状态</Text>
        <View style={styles.chipRow}>
          {ALL_STATUSES.map((label) => (
            <Chip
              key={label}
              label={label}
              selected={status === label}
              onPress={(l) => setStatus(l as ItemStatus)}
              variant="soft"
            />
          ))}
        </View>

        {status === '换季收纳' ? (
          <>
            <Text style={styles.label}>收纳箱号</Text>
            <TextInput
              value={storageBox}
              onChangeText={setStorageBox}
              placeholder="比如：衣柜顶层 2 号箱"
              placeholderTextColor={colors.textMuted}
              style={styles.textField}
            />
          </>
        ) : null}

        {status === '借出' ? (
          <>
            <Text style={styles.label}>借给谁</Text>
            <TextInput
              value={lentTo}
              onChangeText={setLentTo}
              placeholder="比如：小敏"
              placeholderTextColor={colors.textMuted}
              style={styles.textField}
            />
          </>
        ) : null}

        {RETURN_STATUSES.includes(status) ? (
          <ExpectedReturnField
            value={expectedReturn}
            onChange={setExpectedReturn}
          />
        ) : null}

        <Pressable accessibilityRole="button" onPress={saveStatus} style={styles.saveWrap}>
          <LinearGradient
            colors={colors.gradientButton}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.saveButton}
          >
            <Text style={styles.saveButtonText}>保存状态</Text>
          </LinearGradient>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={onDuplicate}
          style={({ pressed }) => [
            styles.duplicateRow,
            pressed ? styles.pressed : null,
          ]}
        >
          <Ionicons name="copy-outline" size={18} color={colors.primary} />
          <Text style={styles.duplicateText}>
            {duplicating ? '复制中…' : '复制单品（同款不同色）'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={confirmDelete}
          style={({ pressed }) => [styles.deleteRow, pressed ? styles.pressed : null]}
        >
          <Text style={styles.deleteText}>删除这件单品</Text>
        </Pressable>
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
  editButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  editText: { fontSize: 16, fontWeight: '600', color: colors.primary },
  content: { paddingHorizontal: spacing.screenHorizontal },
  hero: {
    width: '100%',
    height: 340,
    borderRadius: radius.card,
    marginTop: 8,
    ...makeSoftShadow(colors),
  },
  heroPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  heroPlaceholderText: {
    fontSize: 30,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
    letterSpacing: 6,
  },
  incompleteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.cardSmall,
    padding: 14,
    marginTop: 16,
  },
  incompleteBannerText: {
    flex: 1,
    fontSize: 13,
    color: colors.primaryDeep,
    lineHeight: 19,
  },
  name: { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: 18 },
  meta: { fontSize: 14, color: colors.textSecondary, marginTop: 6 },
  wearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.input,
    minHeight: 50,
    marginTop: 16,
  },
  wearButtonDone: { backgroundColor: colors.primary },
  vaultButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primarySofter,
    borderRadius: radius.input,
    minHeight: 50,
    marginTop: 12,
  },
  vaultButtonText: { fontSize: 14, fontWeight: '600', color: colors.primaryDeep },
  wearButtonText: { fontSize: 16, fontWeight: '700', color: colors.primaryDeep },
  wearButtonTextDone: { color: '#FFFFFF' },
  fieldCard: {
    backgroundColor: colors.primarySofter,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 18,
    gap: 12,
  },
  fieldRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  fieldLabel: { fontSize: 14, color: colors.textSecondary },
  fieldValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    flexShrink: 1,
    textAlign: 'right',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sectionGap,
    marginBottom: 12,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginTop: 16,
    marginBottom: 10,
  },
  textField: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 48,
    paddingHorizontal: 18,
    fontSize: 15,
    color: colors.text,
  },
  saveWrap: { marginTop: 24 },
  saveButton: {
    borderRadius: radius.input,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  duplicateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.input,
    minHeight: 50,
    marginTop: 18,
  },
  duplicateText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDeep,
  },
  deleteRow: {
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 10,
  },
  deleteText: { fontSize: 15, fontWeight: '600', color: '#C93A4B' },
  pressed: { opacity: 0.75 },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 64,
    paddingHorizontal: 32,
  },
});
