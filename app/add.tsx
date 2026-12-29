import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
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
  const {
    addItem, items, hasDemoItems, clearDemoItems,
    demoKeepAsked, markDemoKeepAsked, toggleWearToday,
  } = useWardrobe();
  const [formKey, setFormKey] = useState(0);

  const onSubmit = useCallback(
    async ({ draft, pickedImageUri }: ItemFormSubmit) => {
      const wasFirstReal = !items.some((item) => !item.isDemo);
      const newId = await addItem(draft, pickedImageUri);
      const showActions = () => {
        Alert.alert('保存好啦', '接下来想做什么？', [
          { text: '再加一件', onPress: () => setFormKey((k) => k + 1) },
          {
            text: '今天穿了',
            onPress: () => {
              void toggleWearToday(newId);
              router.replace('/(tabs)/wardrobe');
            },
          },
          {
            text: '用它建搭配',
            onPress: () =>
              router.replace({
                pathname: '/(tabs)/outfits',
                params: { preselectId: newId },
              }),
          },
          { text: '完成', style: 'cancel', onPress: () => router.replace('/(tabs)/wardrobe') },
        ]);
      };
      if (wasFirstReal && hasDemoItems && !demoKeepAsked) {
        Alert.alert(
          '第一件自己的单品保存好啦',
          '衣橱里还有示例单品，要一键清空吗？只删示例，你刚添加的会保留。',
          [
            {
              text: '保留示例',
              style: 'cancel',
              onPress: () => { markDemoKeepAsked(); showActions(); },
            },
            {
              text: '清空示例',
              onPress: () => {
                markDemoKeepAsked();
                void clearDemoItems().then(showActions);
              },
            },
          ],
        );
        return;
      }
      showActions();
    },
    [addItem, router, items, hasDemoItems, clearDemoItems, demoKeepAsked, markDemoKeepAsked, toggleWearToday],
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
      <ItemForm key={formKey} submitLabel="保存到衣橱" onSubmit={onSubmit} />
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
