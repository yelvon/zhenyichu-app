import { useCallback, useEffect, useState } from 'react';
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
import { useWardrobe } from '../../src/context/WardrobeContext';
import { ALL_STATUSES, type ItemStatus } from '../../src/data/demoItems';
import { colors, radius, softShadow, spacing } from '../../src/theme';

/** 单品详情：大图、全部字段、状态切换、编辑入口、删除（二次确认） */
export default function ItemDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, updateItem, deleteItem, loading } = useWardrobe();

  const item = items.find((entry) => entry.id === id);

  const [status, setStatus] = useState<ItemStatus>('在家');
  const [storageBox, setStorageBox] = useState('');
  const [lentTo, setLentTo] = useState('');

  useEffect(() => {
    if (item) {
      setStatus(item.status);
      setStorageBox(item.storageBox ?? '');
      setLentTo(item.lentTo ?? '');
    }
    // 只在切换到另一件单品时同步，避免编辑中被覆盖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const saveStatus = useCallback(async () => {
    if (!item) return;
    await updateItem({
      ...item,
      status,
      storageBox: status === '换季收纳' ? storageBox.trim() || undefined : undefined,
      lentTo: status === '借出' ? lentTo.trim() || undefined : undefined,
    });
    Alert.alert('已保存', `状态已更新为「${status}」。`);
  }, [item, status, storageBox, lentTo, updateItem]);

  const confirmDelete = useCallback(() => {
    if (!item) return;
    Alert.alert(
      '删除这件单品？',
      `「${item.name}」和它的照片会从这台手机上删掉，穿搭组合里也会移除。这个操作不能撤销。`,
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
  }, [item, deleteItem, router]);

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

        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.meta}>
          {item.category} · {item.subcategory}
          {item.price > 0 ? ` · ¥${item.price}` : ''}
        </Text>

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
          onPress={confirmDelete}
          style={({ pressed }) => [styles.deleteRow, pressed ? styles.pressed : null]}
        >
          <Text style={styles.deleteText}>删除这件单品</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
    ...softShadow,
  },
  heroPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  heroPlaceholderText: {
    fontSize: 30,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
    letterSpacing: 6,
  },
  name: { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: 18 },
  meta: { fontSize: 14, color: colors.textSecondary, marginTop: 6 },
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
