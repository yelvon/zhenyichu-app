import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ItemForm, type ItemFormSubmit } from '../src/components/ItemForm';
import { useWardrobe } from '../src/context/WardrobeContext';
import { type ThemeColors } from '../src/theme';
import { useTheme } from '../src/context/ThemeContext';

export default function AddItemScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addItem } = useWardrobe();

  const onSubmit = useCallback(
    async ({ draft, pickedImageUri }: ItemFormSubmit) => {
      await addItem(draft, pickedImageUri);
      router.replace('/(tabs)/wardrobe');
    },
    [addItem, router],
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
        <Text style={styles.headerTitle}>添加单品</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/batch-add')}
          style={styles.batchButton}
        >
          <Text style={styles.batchButtonText}>批量导入</Text>
        </Pressable>
      </View>
      <ItemForm submitLabel="保存到衣橱" onSubmit={onSubmit} />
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
  batchButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  batchButtonText: { fontSize: 15, fontWeight: '600', color: colors.primary },
});
