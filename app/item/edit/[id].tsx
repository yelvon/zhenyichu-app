import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ItemForm, type ItemFormSubmit } from '../../../src/components/ItemForm';
import { useWardrobe } from '../../../src/context/WardrobeContext';
import { type ThemeColors } from '../../../src/theme';
import { useTheme } from '../../../src/context/ThemeContext';

/** 编辑单品：复用添加页表单，保存后回详情页 */
export default function EditItemScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, updateItem, loading } = useWardrobe();

  const item = items.find((entry) => entry.id === id);

  const onSubmit = useCallback(
    async ({ draft, pickedImageUri, photoRemoved }: ItemFormSubmit) => {
      await updateItem(draft, { pickedImageUri, photoRemoved });
      router.back();
    },
    [updateItem, router],
  );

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
        <Text style={styles.headerTitle}>编辑单品</Text>
        <View style={styles.backButton} />
      </View>
      {item ? (
        <ItemForm initial={item} submitLabel="保存修改" onSubmit={onSubmit} />
      ) : (
        <Text style={styles.emptyText}>
          {loading ? '正在打开衣橱…' : '这件单品已经不在衣橱里啦。'}
        </Text>
      )}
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
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 64,
    paddingHorizontal: 32,
  },
});
