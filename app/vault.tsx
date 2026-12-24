import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Chip } from '../src/components/Chip';
import { useWardrobe } from '../src/context/WardrobeContext';
import {
  DOCUMENT_KINDS,
  type DocumentKind,
  type ItemDocument,
} from '../src/data/demoItems';
import { isValidPin } from '../src/lib/vault';
import { radius, spacing, type ThemeColors } from '../src/theme';
import { useTheme } from '../src/context/ThemeContext';

const LOCK_NOTE =
  '这把锁防的是随手翻看，凭证照片本身未加密，和单品照片一样只存在这台手机里。';

/**
 * 首饰保险箱：证书/发票凭证按首饰分组，PIN 锁防随手翻看。
 * 离开本页或 App 切后台自动上锁；详情页只显示件数，查看要过锁。
 */
export default function VaultScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const {
    items,
    documents,
    vaultUnlocked,
    vaultHasPin,
    setupVaultPin,
    unlockVault,
    lockVault,
    changeVaultPin,
    resetVaultPin,
    addDocument,
    deleteDocument,
    setVaultLockPaused,
    loading,
  } = useWardrobe();
  const params = useLocalSearchParams<{ itemId?: string }>();
  const insets = useSafeAreaInsets();

  const header = (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="返回"
        onPress={() => router.back()}
        style={styles.backButton}
      >
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>
      <Text style={styles.headerTitle}>首饰保险箱</Text>
      <View style={styles.backButton} />
    </View>
  );

  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');
  const [busy, setBusy] = useState(false);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(
    params.itemId ?? null,
  );
  const [kind, setKind] = useState<DocumentKind>('证书');
  const [note, setNote] = useState('');
  const [viewing, setViewing] = useState<ItemDocument | null>(null);

  const [changingPin, setChangingPin] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [nextPin, setNextPin] = useState('');

  // 离开保险箱页自动上锁（每次离开都锁，包括第一次）
  useFocusEffect(
    useCallback(
      () => () => {
        lockVault();
        setPin('');
        setViewing(null);
      },
      [lockVault],
    ),
  );

  // 切后台上锁时一并关掉大图，重新解锁不会自动重现
  useEffect(() => {
    if (!vaultUnlocked) setViewing(null);
  }, [vaultUnlocked]);

  const jewelryItems = useMemo(
    () => items.filter((item) => item.category === '首饰'),
    [items],
  );

  const docsByItem = useMemo(() => {
    const map = new Map<string, ItemDocument[]>();
    for (const doc of documents) {
      const list = map.get(doc.itemId) ?? [];
      list.push(doc);
      map.set(doc.itemId, list);
    }
    return map;
  }, [documents]);

  const handleSetup = async () => {
    if (!isValidPin(pin)) {
      setPinError('PIN 要是 4-6 位数字。');
      return;
    }
    if (pin !== pinConfirm) {
      setPinError('两次输入的 PIN 不一致，再试一次。');
      return;
    }
    setBusy(true);
    try {
      await setupVaultPin(pin);
      setPin('');
      setPinConfirm('');
      setPinError('');
    } catch {
      setPinError('设置失败，请重试。');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async () => {
    if (!isValidPin(pin)) {
      setPinError('PIN 是 4-6 位数字。');
      return;
    }
    setBusy(true);
    try {
      const ok = await unlockVault(pin);
      if (ok) {
        setPin('');
        setPinError('');
      } else {
        setPinError('PIN 不对，再想想。');
      }
    } catch {
      setPinError('解锁失败，请重试。');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = () => {
    Alert.alert(
      '重置 PIN？',
      `重置只换 PIN，凭证都会保留。${LOCK_NOTE}`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '重置 PIN',
          onPress: () => {
            void (async () => {
              await resetVaultPin();
              setPin('');
              setPinConfirm('');
              setPinError('');
            })();
          },
        },
      ],
    );
  };

  const handleChangePin = async () => {
    if (!isValidPin(nextPin)) {
      Alert.alert('新 PIN 要是 4-6 位数字');
      return;
    }
    setBusy(true);
    try {
      const ok = await changeVaultPin(currentPin, nextPin);
      if (ok) {
        Alert.alert('PIN 已更新');
        setChangingPin(false);
        setCurrentPin('');
        setNextPin('');
      } else {
        Alert.alert('当前 PIN 不对', '改 PIN 要先输对当前 PIN。');
      }
    } finally {
      setBusy(false);
    }
  };

  const pickAndAdd = async (source: 'camera' | 'album') => {
    if (
      !selectedItemId ||
      !jewelryItems.some((item) => item.id === selectedItemId)
    ) {
      Alert.alert('先选一件首饰', '凭证要挂在具体首饰下面。');
      return;
    }
    // 拍照/选图会切后台，这段时间暂停自动上锁，回来不用重输 PIN
    setVaultLockPaused(true);
    try {
    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        source === 'camera' ? '需要相机权限' : '需要相册权限',
        '请在系统设置里允许珍衣橱访问后再试。',
      );
      return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.85 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.85,
          });
    if (result.canceled || !result.assets[0]) return;
    setBusy(true);
    try {
      await addDocument(selectedItemId, kind, result.assets[0].uri, note);
      setNote('');
    } catch {
      Alert.alert('添加失败', '凭证照片没存上，请重试。');
    } finally {
      setBusy(false);
    }
    } catch {
      Alert.alert('添加失败', '没能打开相机或相册，请重试。');
    } finally {
      setVaultLockPaused(false);
    }
  };

  const confirmDeleteDoc = (doc: ItemDocument) => {
    Alert.alert('删除这份凭证？', '照片文件也会一起删掉，删了就找不回来了。', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void deleteDocument(doc.id);
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        {header}
        <ActivityIndicator
          color={colors.primary}
          style={{ marginTop: 64 }}
        />
      </View>
    );
  }

  if (!vaultUnlocked) {
    const isSetup = !vaultHasPin;
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        {header}
        <ScrollView contentContainerStyle={styles.lockContent}>
        <View style={styles.lockIcon}>
          <Ionicons name="lock-closed-outline" size={34} color={colors.primary} />
        </View>
        <Text style={styles.lockTitle}>
          {isSetup ? '给保险箱设置 PIN' : '首饰保险箱'}
        </Text>
        <Text style={styles.lockNote}>{LOCK_NOTE}</Text>
        <TextInput
          value={pin}
          onChangeText={(text) => setPin(text.replace(/\D/g, '').slice(0, 6))}
          placeholder={isSetup ? '设置 4-6 位数字 PIN' : '输入 PIN 解锁'}
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          secureTextEntry
          style={styles.pinInput}
        />
        {isSetup ? (
          <TextInput
            value={pinConfirm}
            onChangeText={(text) =>
              setPinConfirm(text.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="再输入一次确认"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            secureTextEntry
            style={styles.pinInput}
          />
        ) : null}
        {pinError ? <Text style={styles.pinError}>{pinError}</Text> : null}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void (isSetup ? handleSetup() : handleUnlock())}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed || busy ? styles.pressed : null,
          ]}
        >
          {busy ? (
            <ActivityIndicator color={'#FFFFFF'} />
          ) : (
            <Text style={styles.primaryButtonText}>
              {isSetup ? '设置并进入' : '解锁'}
            </Text>
          )}
        </Pressable>
        {!isSetup ? (
          <Pressable
            accessibilityRole="button"
            onPress={handleForgot}
            style={styles.forgotButton}
          >
            <Text style={styles.forgotText}>忘记 PIN？重置</Text>
          </Pressable>
        ) : null}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {header}
      <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.summary}>
        共 {documents.length} 份凭证 · {LOCK_NOTE}
      </Text>

      <Text style={styles.sectionTitle}>添加凭证</Text>
      {jewelryItems.length === 0 ? (
        <Text style={styles.emptyText}>
          衣橱里还没有首饰单品，先去添加一件首饰，再来存它的证书和发票。
        </Text>
      ) : (
        <>
          <Text style={styles.label}>挂在哪件首饰下</Text>
          <View style={styles.chipRow}>
            {jewelryItems.map((item) => (
              <Chip
                key={item.id}
                label={item.name}
                selected={selectedItemId === item.id}
                onPress={() => setSelectedItemId(item.id)}
              />
            ))}
          </View>
          <Text style={styles.label}>凭证类型</Text>
          <View style={styles.chipRow}>
            {DOCUMENT_KINDS.map((k) => (
              <Chip
                key={k}
                label={k}
                selected={kind === k}
                onPress={() => setKind(k)}
              />
            ))}
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="备注（可选，如证书编号、购买门店）"
            placeholderTextColor={colors.textMuted}
            style={styles.noteInput}
          />
          <View style={styles.addRow}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void pickAndAdd('camera')}
              style={({ pressed }) => [
                styles.addButton,
                pressed || busy ? styles.pressed : null,
              ]}
            >
              <Ionicons name="camera-outline" size={18} color={colors.primary} />
              <Text style={styles.addButtonText}>拍照添加</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void pickAndAdd('album')}
              style={({ pressed }) => [
                styles.addButton,
                pressed || busy ? styles.pressed : null,
              ]}
            >
              <Ionicons name="images-outline" size={18} color={colors.primary} />
              <Text style={styles.addButtonText}>从相册选</Text>
            </Pressable>
          </View>
        </>
      )}

      <Text style={styles.sectionTitle}>全部凭证</Text>
      {documents.length === 0 ? (
        <Text style={styles.emptyText}>
          还没有凭证。把证书、发票拍下来存这里，以后找起来不用翻抽屉。
        </Text>
      ) : (
        items
          .filter((item) => (docsByItem.get(item.id)?.length ?? 0) > 0)
          .map((item) => (
            <View key={item.id} style={styles.groupCard}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/item/${item.id}`)}
              >
                <Text style={styles.groupTitle}>
                  {item.name}
                  <Text style={styles.groupMeta}>
                    {' '}
                    · {item.subcategory} ·{' '}
                    {docsByItem.get(item.id)?.length ?? 0} 份
                  </Text>
                </Text>
              </Pressable>
              <View style={styles.docGrid}>
                {(docsByItem.get(item.id) ?? []).map((doc) => (
                  <View key={doc.id} style={styles.docCell}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`查看${item.name}的${doc.kind}`}
                      onPress={() => setViewing(doc)}
                    >
                      <Image
                        source={{ uri: doc.imageUri }}
                        style={styles.docImage}
                        contentFit="cover"
                      />
                    </Pressable>
                    <Text style={styles.docKind} numberOfLines={1}>
                      {doc.kind}
                      {doc.note ? ` · ${doc.note}` : ''}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`删除${item.name}的${doc.kind}`}
                      onPress={() => confirmDeleteDoc(doc)}
                      style={styles.docDelete}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={colors.textMuted}
                      />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ))
      )}

      <Text style={styles.sectionTitle}>PIN 管理</Text>
      {changingPin ? (
        <View style={styles.pinCard}>
          <TextInput
            value={currentPin}
            onChangeText={(text) =>
              setCurrentPin(text.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="当前 PIN"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            secureTextEntry
            style={styles.pinInput}
          />
          <TextInput
            value={nextPin}
            onChangeText={(text) =>
              setNextPin(text.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="新 PIN（4-6 位数字）"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            secureTextEntry
            style={styles.pinInput}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void handleChangePin()}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed || busy ? styles.pressed : null,
            ]}
          >
            <Text style={styles.primaryButtonText}>确认修改</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setChangingPin(true)}
          style={styles.addButton}
        >
          <Ionicons name="key-outline" size={18} color={colors.primary} />
          <Text style={styles.addButtonText}>修改 PIN</Text>
        </Pressable>
      )}

      <Modal visible={viewing !== null} transparent animationType="fade">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="关闭凭证大图"
          onPress={() => setViewing(null)}
          style={styles.viewerBackdrop}
        >
          {viewing ? (
            <Image
              source={{ uri: viewing.imageUri }}
              style={styles.viewerImage}
              contentFit="contain"
            />
          ) : null}
          <Text style={styles.viewerHint}>
            {viewing ? `${viewing.kind}${viewing.note ? ` · ${viewing.note}` : ''} · 点任意处关闭` : ''}
          </Text>
        </Pressable>
      </Modal>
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
  content: { padding: spacing.screenHorizontal, paddingBottom: 40 },
  lockContent: {
    padding: spacing.screenHorizontal,
    paddingTop: 40,
    alignItems: 'stretch',
  },
  lockIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  lockTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  lockNote: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
    marginVertical: 14,
  },
  pinInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.cardSmall,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    letterSpacing: 4,
    textAlign: 'center',
    color: colors.text,
    marginBottom: 14,
  },
  pinError: {
    fontSize: 13,
    color: colors.primaryDeep,
    textAlign: 'center',
    marginBottom: 14,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.chip,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  forgotButton: { alignItems: 'center', paddingVertical: 14 },
  forgotText: { fontSize: 13, color: colors.textMuted },
  summary: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.screenHorizontal,
    marginBottom: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    marginTop: 10,
    marginBottom: 6,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  noteInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.cardSmall,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.text,
    marginTop: 14,
  },
  addRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  addButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.chip,
    paddingVertical: 12,
  },
  addButtonText: { fontSize: 14, fontWeight: '600', color: colors.primary },
  emptyText: { fontSize: 13, lineHeight: 19, color: colors.textMuted },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 14,
  },
  groupTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  groupMeta: { fontSize: 12, fontWeight: '400', color: colors.textMuted },
  docGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  docCell: { width: '31%' },
  docImage: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.cardSmall,
    backgroundColor: colors.primarySoft,
  },
  docKind: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
    paddingRight: 18,
  },
  docDelete: { position: 'absolute', right: 0, bottom: -2, padding: 2 },
  pinCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.card,
    padding: 14,
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.screenHorizontal,
  },
  viewerImage: { width: '100%', height: '80%' },
  viewerHint: { color: '#FFFFFF', fontSize: 13, marginTop: 14 },
  pressed: { opacity: 0.75 },
});
