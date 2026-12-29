import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWardrobe } from '../../src/context/WardrobeContext';
import { AnimatedNumber } from '../../src/components/motion';
import { exportBackup, pickBackupFile } from '../../src/lib/backup';
import {
  THEMES,
  radius,
  makeSoftShadow,
  spacing,
  type ThemeColors,
} from '../../src/theme';
import { useTheme, useThemeSelection } from '../../src/context/ThemeContext';

/**
 * 我的页：真实统计 + 本地备份导出/导入 + 清空演示 + 隐私说明。
 * 备份是单个 JSON 文件（照片 base64 内嵌），经系统分享/选文件由用户处置，
 * 无任何云端环节。
 */
export default function ProfileScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { themeId, setThemeId } = useThemeSelection();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    items,
    categories,
    customCategories,
    outfits,
    wearLog,
    documents,
    clearDemoItems,
    hasDemoItems,
    importBackup,
    lastBackupAt,
    markBackupDone,
    checklistHidden,
    setChecklistHidden,
  } = useWardrobe();
  const [busy, setBusy] = useState(false);

  const totalValue = useMemo(
    () => items.reduce((sum, item) => sum + item.price, 0),
    [items],
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const confirmClearDemo = useCallback(() => {
    Alert.alert(
      '清空演示数据？',
      '演示单品会被全部删掉，你自己添加的单品会保留，重启也不会再出现。这个操作不能撤销。',
      [
        { text: '再想想', style: 'cancel' },
        {
          text: '清空',
          style: 'destructive',
          onPress: () => {
            void clearDemoItems();
          },
        },
      ],
    );
  }, [clearDemoItems]);

  const onExport = useCallback(async () => {
    if (busy) return;
    const doExport = async () => {
      setBusy(true);
      try {
        await exportBackup(items, outfits, wearLog, documents, customCategories);
        markBackupDone();
      } catch (error) {
        Alert.alert(
          '导出没成功',
          error instanceof Error ? error.message : '备份文件没能生成，再试一次吧。',
        );
      } finally {
        setBusy(false);
      }
    };
    if (documents.length > 0) {
      Alert.alert(
        '备份包含首饰凭证',
        `这份备份会带上保险箱里的 ${documents.length} 份凭证照片（证书/发票），分享出去对方就能看到。确定导出吗？`,
        [
          { text: '取消', style: 'cancel' },
          { text: '确定导出', onPress: () => void doExport() },
        ],
      );
      return;
    }
    await doExport();
  }, [busy, items, outfits, wearLog, documents, customCategories, markBackupDone]);

  const onImport = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    let backup: Awaited<ReturnType<typeof pickBackupFile>>;
    try {
      backup = await pickBackupFile();
    } catch (error) {
      setBusy(false);
      Alert.alert(
        '导入没成功',
        error instanceof Error ? error.message : '这份备份读不出来，再试一次吧。',
      );
      return;
    }
    if (!backup) {
      setBusy(false);
      return;
    }
    const pickedBackup = backup;
    const runImport = async (mode: 'merge' | 'replace') => {
      try {
        const result = await importBackup(pickedBackup, mode);
        Alert.alert(
          mode === 'merge' ? '合并完成' : '恢复完成',
          mode === 'merge'
            ? `新增 ${result.addedItems} 件单品、${result.addedOutfits} 套穿搭、${result.addedWearLogs} 条穿着记录、${result.addedDocuments} 份首饰凭证${result.skippedDocuments > 0 ? `（跳过 ${result.skippedDocuments} 份重复或无对应单品的凭证）` : ''}。`
            : `已恢复 ${result.addedItems} 件单品、${result.addedOutfits} 套穿搭、${result.addedWearLogs} 条穿着记录、${result.addedDocuments} 份首饰凭证。保险箱 PIN 不在备份里，进保险箱重新设置即可。`,
        );
      } catch (error) {
        Alert.alert(
          '导入没成功',
          error instanceof Error ? error.message : '这份备份没能导入，再试一次吧。',
        );
      } finally {
        setBusy(false);
      }
    };
    Alert.alert(
      '导入这份备份？',
      `备份里有 ${backup.items.length} 件单品、${backup.outfits.length} 套穿搭、${backup.wearLog?.length ?? 0} 条穿着记录。\n\n覆盖恢复：删掉本机现在的全部单品、组合和穿着记录，用备份替换。\n合并导入：保留现在的，只新增备份里没有的（同 id 跳过）。`,
      [
        {
          text: '取消',
          style: 'cancel',
          onPress: () => setBusy(false),
        },
        {
          text: '合并导入',
          onPress: () => {
            void runImport('merge');
          },
        },
        {
          text: '覆盖恢复',
          style: 'destructive',
          onPress: () => {
            void runImport('replace');
          },
        },
      ],
      { cancelable: false },
    );
  }, [busy, importBackup]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>我的</Text>

        <Pressable
          accessibilityRole="button"
          onPress={onExport}
          style={({ pressed }) => [styles.safetyCard, pressed ? styles.pressed : null]}
        >
          <Ionicons name="shield-checkmark-outline" size={22} color={colors.primary} />
          <View style={styles.actionTextWrap}>
            <Text style={styles.actionText}>数据安全</Text>
            <Text style={styles.actionHint}>
              {lastBackupAt
                ? `上次备份：${new Date(lastBackupAt).toLocaleString('zh-CN')}，点这里再导出一份`
                : '从未备份过，数据只在这台手机上，点这里导出一份备份'}
            </Text>
          </View>
        </Pressable>

        <View style={styles.statsCard}>
          <View style={styles.stat}>
            <AnimatedNumber value={items.length} style={styles.statValue} />
            <Text style={styles.statLabel}>件单品</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <AnimatedNumber value={outfits.length} style={styles.statValue} />
            <Text style={styles.statLabel}>套穿搭</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <AnimatedNumber value={totalValue} prefix="¥" style={styles.statValue} />
            <Text style={styles.statLabel}>衣橱总价值</Text>
          </View>
        </View>

        <View style={styles.categoryCard}>
          {categories.map((category) => (
            <View key={category} style={styles.categoryRow}>
              <Text style={styles.categoryName}>{category}</Text>
              <Text style={styles.categoryCount}>
                {categoryCounts.get(category) ?? 0} 件
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>衣橱回顾</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/cold-palace')}
          style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
        >
          <Ionicons name="snow-outline" size={22} color={colors.primary} />
          <View style={styles.actionTextWrap}>
            <Text style={styles.actionText}>冷宫清单</Text>
            <Text style={styles.actionHint}>
              90 / 180 天没穿的单品，救出来穿一次或断舍离
            </Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/calendar')}
          style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
        >
          <Ionicons name="calendar-outline" size={22} color={colors.primary} />
          <View style={styles.actionTextWrap}>
            <Text style={styles.actionText}>穿搭日历</Text>
            <Text style={styles.actionHint}>
              按月回看每天穿了什么，忘了记的可以补记
            </Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/vault')}
          style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
        >
          <Ionicons name="lock-closed-outline" size={22} color={colors.primary} />
          <View style={styles.actionTextWrap}>
            <Text style={styles.actionText}>首饰保险箱</Text>
            <Text style={styles.actionHint}>
              证书和发票照片，PIN 锁防随手翻看
            </Text>
          </View>
        </Pressable>

        <Text style={styles.sectionTitle}>收纳</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/boxes')}
          style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
        >
          <Ionicons name="cube-outline" size={22} color={colors.primary} />
          <View style={styles.actionTextWrap}>
            <Text style={styles.actionText}>收纳箱子清单</Text>
            <Text style={styles.actionHint}>
              按箱号查看换季收纳的单品，找东西不用一个个箱子翻
            </Text>
          </View>
        </Pressable>

        <Text style={styles.sectionTitle}>主题换肤</Text>
        <View style={styles.themeRow}>
          {THEMES.map((theme) => {
            const selected = theme.id === themeId;
            return (
              <Pressable
                key={theme.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`主题${theme.label}`}
                onPress={() => setThemeId(theme.id)}
                style={({ pressed }) => [
                  styles.themeOption,
                  selected ? styles.themeOptionSelected : null,
                  pressed ? styles.pressed : null,
                ]}
              >
                <View
                  style={[
                    styles.themeSwatch,
                    { backgroundColor: theme.colors.primary },
                  ]}
                />
                <Text style={styles.themeLabel}>{theme.label}</Text>
                {selected ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={colors.primary}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>本地备份</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onExport}
          style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
        >
          <Ionicons name="share-outline" size={22} color={colors.primary} />
          <View style={styles.actionTextWrap}>
            <Text style={styles.actionText}>导出备份文件</Text>
            <Text style={styles.actionHint}>
              单品和照片打包成一个 JSON 文件，由你保存到想放的地方
            </Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onImport}
          style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
        >
          <Ionicons name="download-outline" size={22} color={colors.primary} />
          <View style={styles.actionTextWrap}>
            <Text style={styles.actionText}>导入备份文件</Text>
            <Text style={styles.actionHint}>
              选一份之前导出的备份，可覆盖恢复或合并导入
            </Text>
          </View>
        </Pressable>

        {hasDemoItems ? (
          <Pressable
            accessibilityRole="button"
            onPress={confirmClearDemo}
            style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
          >
            <Ionicons name="trash-outline" size={22} color={colors.primary} />
            <View style={styles.actionTextWrap}>
              <Text style={styles.actionText}>清空演示数据</Text>
              <Text style={styles.actionHint}>
                只删演示单品，保留你添加的，重启不会再出现
              </Text>
            </View>
          </Pressable>
        ) : null}

        {checklistHidden ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setChecklistHidden(false)}
            style={({ pressed }) => [styles.actionRow, pressed ? styles.pressed : null]}
          >
            <Ionicons name="list-outline" size={22} color={colors.primary} />
            <View style={styles.actionTextWrap}>
              <Text style={styles.actionText}>重新打开首页三步清单</Text>
              <Text style={styles.actionHint}>添加单品、记穿着、建搭配，全部完成会自动消失</Text>
            </View>
          </Pressable>
        ) : null}

        <View style={styles.privacyCard}>
          <Ionicons name="lock-closed-outline" size={20} color={colors.primaryDeep} />
          <Text style={styles.privacyText}>
            数据只存这台手机，不上传云端、不用注册登录。
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.screenHorizontal },
  title: { fontSize: 26, fontWeight: '700', color: colors.text, marginTop: 12 },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.card,
    paddingVertical: 20,
    marginTop: 18,
    ...makeSoftShadow(colors),
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 22, fontWeight: '700', color: colors.primaryDeep },
  statLabel: { fontSize: 13, color: colors.textSecondary },
  statDivider: { width: 1, backgroundColor: colors.borderSoft },
  categoryCard: {
    backgroundColor: colors.primarySofter,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 14,
    gap: 12,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryName: { fontSize: 15, fontWeight: '600', color: colors.text },
  categoryCount: { fontSize: 14, color: colors.textSecondary },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sectionGap,
    marginBottom: 12,
  },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  themeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.chip,
    paddingHorizontal: 14,
    minHeight: 44,
  },
  themeOptionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySofter },
  themeSwatch: { width: 18, height: 18, borderRadius: 9 },
  themeLabel: { fontSize: 14, color: colors.text },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.cardSmall,
    padding: 16,
    marginBottom: 10,
  },
  actionTextWrap: { flex: 1 },
  actionText: { fontSize: 16, fontWeight: '600', color: colors.primaryDeep },
  actionHint: { fontSize: 13, color: colors.textSecondary, marginTop: 4, lineHeight: 19 },
  pressed: { opacity: 0.75 },
  safetyCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.primarySoft, borderRadius: radius.card,
    padding: 16, marginTop: 18,
  },
  privacyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.primarySofter,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 14,
  },
  privacyText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 21 },
});
