import { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWardrobe } from '../../src/context/WardrobeContext';
import { colors, radius, softShadow, spacing } from '../../src/theme';

/** 我的页占位：衣橱小统计 + 演示数据一键清空 + 后续功能说明 */
export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { items, clearDemoItems, hasDemoItems } = useWardrobe();

  const totalValue = useMemo(
    () => items.reduce((sum, item) => sum + item.price, 0),
    [items],
  );

  const confirmClearDemo = () => {
    Alert.alert(
      '清空演示数据？',
      '演示单品会被全部删掉，你自己添加的单品会保留。这个操作不能撤销。',
      [
        { text: '再想想', style: 'cancel' },
        { text: '清空', style: 'destructive', onPress: clearDemoItems },
      ],
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Text style={styles.title}>我的</Text>

      <View style={styles.statsCard}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{items.length}</Text>
          <Text style={styles.statLabel}>件单品</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statValue}>¥{totalValue}</Text>
          <Text style={styles.statLabel}>衣橱总价值</Text>
        </View>
      </View>

      {hasDemoItems ? (
        <Pressable
          accessibilityRole="button"
          onPress={confirmClearDemo}
          style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
        >
          <Text style={styles.actionText}>清空演示数据</Text>
          <Text style={styles.actionHint}>只删演示单品，保留你添加的</Text>
        </Pressable>
      ) : null}

      <View style={styles.placeholder}>
        <Text style={styles.placeholderTitle}>更多功能在路上</Text>
        <Text style={styles.placeholderText}>
          贵重物品保险箱、主题换肤、本地备份导出/导入都在排期里。数据默认只存这台手机，不用注册登录。
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.screenHorizontal,
  },
  title: { fontSize: 26, fontWeight: '700', color: colors.text, marginTop: 12 },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.card,
    paddingVertical: 20,
    marginTop: 18,
    ...softShadow,
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 22, fontWeight: '700', color: colors.primaryDeep },
  statLabel: { fontSize: 13, color: colors.textSecondary },
  statDivider: { width: 1, backgroundColor: colors.borderSoft },
  actionRow: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.cardSmall,
    padding: 16,
    marginTop: spacing.sectionGap,
  },
  actionText: { fontSize: 16, fontWeight: '600', color: colors.primaryDeep },
  actionHint: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  pressed: { opacity: 0.75 },
  placeholder: {
    marginTop: spacing.sectionGap,
    backgroundColor: colors.primarySofter,
    borderRadius: radius.card,
    padding: 18,
  },
  placeholderTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  placeholderText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 8,
    lineHeight: 21,
  },
});
