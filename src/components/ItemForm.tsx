import { useCallback, useMemo, useState } from 'react';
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
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddCategory } from './AddCategory';
import { Chip } from './Chip';
import { PressableScale } from './motion';
import { ExpectedReturnField } from './ExpectedReturnField';
import {
  ALL_SEASONS,
  ALL_STATUSES,
  COLOR_OPTIONS,
  RETURN_STATUSES,
  type Category,
  type ItemStatus,
  type Season,
  type WardrobeItem,
} from '../data/demoItems';
import { isValidISODate } from '../lib/dates';
import { radius, type ThemeColors } from '../theme';
import { useTheme } from '../context/ThemeContext';
import { useWardrobe } from '../context/WardrobeContext';

export interface ItemFormSubmit {
  draft: WardrobeItem;
  /** 刚拍/刚选的临时图片 URI，保存时复制进沙盒 */
  pickedImageUri?: string;
  /** 用户删掉了原有照片 */
  photoRemoved: boolean;
}

interface ItemFormProps {
  initial?: WardrobeItem;
  submitLabel: string;
  onSubmit: (result: ItemFormSubmit) => Promise<void>;
}

/**
 * 单品表单（添加/编辑共用）：小红书风胶囊 chip + 浅粉拍照区。
 * 相机/相册权限只在用户点拍照/选图时申请。
 */
export function ItemForm({ initial, submitLabel, onSubmit }: ItemFormProps) {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const {
    categories, subcategoriesOf, addCategory, addSubcategory,
    lastEntrySeasons, lastEntryStatus, rememberEntryDefaults,
  } = useWardrobe();

  const [pickedUri, setPickedUri] = useState<string | undefined>(undefined);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<Category>(initial?.category ?? '服装');
  const [subcategory, setSubcategory] = useState<string>(
    initial?.subcategory ?? '大衣',
  );
  const [colorIndex, setColorIndex] = useState(() => {
    const index = COLOR_OPTIONS.findIndex((c) => c.name === initial?.colorName);
    return index >= 0 ? index : 0;
  });
  const [seasons, setSeasons] = useState<Season[]>(
    initial?.seasons ?? (lastEntrySeasons.length > 0 ? lastEntrySeasons : []),
  );
  const [priceText, setPriceText] = useState(
    initial && initial.price > 0 ? String(initial.price) : '',
  );
  const [status, setStatus] = useState<ItemStatus>(initial?.status ?? lastEntryStatus);
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [purchaseDate, setPurchaseDate] = useState(initial?.purchaseDate ?? '');
  const [material, setMaterial] = useState(initial?.material ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [storageBox, setStorageBox] = useState(initial?.storageBox ?? '');
  const [lentTo, setLentTo] = useState(initial?.lentTo ?? '');
  const [expectedReturn, setExpectedReturn] = useState(initial?.expectedReturn ?? '');
  const [saving, setSaving] = useState(false);

  const subcategories = useMemo(
    () => subcategoriesOf(category),
    [subcategoriesOf, category],
  );
  const displayUri = pickedUri ?? (photoRemoved ? undefined : initial?.imageUri);

  const onSelectCategory = useCallback(
    (label: string) => {
      setCategory(label);
      setSubcategory(subcategoriesOf(label)[0] ?? '');
    },
    [subcategoriesOf],
  );

  const toggleSeason = useCallback((label: string) => {
    const season = label as Season;
    setSeasons((prev) =>
      prev.includes(season)
        ? prev.filter((s) => s !== season)
        : [...prev, season],
    );
  }, []);

  const pickFromLibrary = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        '需要相册权限',
        '去系统设置里打开相册权限后就能选照片啦。也可以先不加照片，直接保存这件单品。',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setPickedUri(result.assets[0].uri);
      setPhotoRemoved(false);
    }
  }, []);

  const takePhoto = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        '需要相机权限',
        '去系统设置里打开相机权限后就能拍照啦。也可以先不加照片，直接保存这件单品。',
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!result.canceled && result.assets[0]) {
      setPickedUri(result.assets[0].uri);
      setPhotoRemoved(false);
    }
  }, []);

  const removePhoto = useCallback(() => {
    setPickedUri(undefined);
    setPhotoRemoved(true);
  }, []);

  const save = useCallback(async () => {
    // 必填只有拍照/选图 + 分类；名字没填自动生成，颜色/季节/价格/状态都可跳过
    if (!initial && !pickedUri) {
      Alert.alert('先拍张照片吧', '拍照或从相册选一张图，再选好分类就能保存，其他都可以以后补。');
      return;
    }
    const nowDate = new Date();
    const trimmed =
      name.trim() ||
      `${subcategory || category}·${nowDate.getMonth() + 1}月${nowDate.getDate()}日`;
    if (!subcategory) {
      Alert.alert(
        '还差二级类目',
        '这个类目下还没有二级类目，点「添加分类」加一个吧，比如「帽子」。',
      );
      return;
    }
    const trimmedReturn = expectedReturn.trim();
    if (
      RETURN_STATUSES.includes(status) &&
      trimmedReturn &&
      !isValidISODate(trimmedReturn)
    ) {
      Alert.alert('日期格式不对', '预计取回日请填成 2026-12-31 这样的格式，或者点上面的快捷选项。');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const color = COLOR_OPTIONS[colorIndex];
      const draft: WardrobeItem = {
        id: initial?.id ?? `item-${Date.now()}`,
        name: trimmed,
        category,
        subcategory,
        colorName: color.name,
        gradient: color.gradient,
        price: Number.parseInt(priceText, 10) || 0,
        seasons,
        status,
        brand: brand.trim() || undefined,
        purchaseDate: purchaseDate.trim() || undefined,
        material: material.trim() || undefined,
        note: note.trim() || undefined,
        storageBox: status === '换季收纳' ? storageBox.trim() || undefined : undefined,
        lentTo: status === '借出' ? lentTo.trim() || undefined : undefined,
        statusSince: initial?.statusSince,
        expectedReturn: RETURN_STATUSES.includes(status)
          ? trimmedReturn || undefined
          : undefined,
        photoPath: initial?.photoPath,
        // 待完善标记：名称还是占位名（没改过）就保留，改过名称才去掉，
        // 免得点进编辑页看一眼保存就误清
        incomplete: initial?.incomplete
          ? trimmed === initial.name
          : false,
        tileHeight:
          initial?.tileHeight ?? 150 + (trimmed.length % 4) * 18,
        isDemo: initial?.isDemo,
        createdAt: initial?.createdAt,
      };
      rememberEntryDefaults(seasons, status);
      await onSubmit({ draft, pickedImageUri: pickedUri, photoRemoved });
    } catch {
      Alert.alert('保存没成功', '这件单品没能存到本机，再试一次吧。');
    } finally {
      setSaving(false);
    }
  }, [
    name, saving, colorIndex, initial, category, subcategory, priceText,
    seasons, status, brand, purchaseDate, material, note, storageBox, lentTo,
    expectedReturn,
    onSubmit, pickedUri, photoRemoved, rememberEntryDefaults,
  ]);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom, 16) + 12 },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {initial?.incomplete ? (
        <View style={styles.incompleteBanner}>
          <Ionicons name="sparkles-outline" size={18} color={colors.primaryDeep} />
          <Text style={styles.incompleteBannerText}>
            这件是待完善单品，把名称改成真实名字（顺便补颜色等信息）保存后，标记会自动去掉；名称没改的话标记会保留。
          </Text>
        </View>
      ) : null}

      <View style={styles.photoArea}>
        {displayUri ? (
          <View style={styles.photoPreviewWrap}>
            <Image
              source={{ uri: displayUri }}
              style={styles.photoPreview}
              contentFit="cover"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="删除照片"
              onPress={removePhoto}
              style={styles.photoRemove}
            >
              <Ionicons name="close" size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        ) : null}
        <View style={styles.photoActions}>
          <Pressable accessibilityRole="button" onPress={takePhoto} style={styles.photoAction}>
            <Ionicons name="camera-outline" size={30} color={colors.primary} />
            <Text style={styles.photoActionText}>拍照</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={pickFromLibrary} style={styles.photoAction}>
            <Ionicons name="images-outline" size={30} color={colors.primary} />
            <Text style={styles.photoActionText}>从相册选择</Text>
          </Pressable>
        </View>
        <Text style={styles.photoHint}>照片只存这台手机，不会上传</Text>
      </View>

      <Text style={styles.label}>名称（可不填，自动生成）</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="不填会自动生成，如：大衣·12月29日"
        placeholderTextColor={colors.textMuted}
        style={styles.textField}
      />

      <Text style={styles.label}>类目</Text>
      <View style={styles.chipRow}>
        {categories.map((label) => (
          <Chip key={label} label={label} selected={category === label} onPress={onSelectCategory} variant="solid" />
        ))}
        <AddCategory
          placeholder="新类目名，如：配饰"
          onAdd={addCategory}
          onAdded={(name) => {
            setCategory(name);
            setSubcategory('');
          }}
        />
      </View>

      <Text style={styles.label}>二级类目</Text>
      <View style={styles.chipRow}>
        {subcategories.map((label) => (
          <Chip key={label} label={label} selected={subcategory === label} onPress={setSubcategory} variant="soft" />
        ))}
        <AddCategory
          placeholder={`在「${category}」下加二级，如：帽子`}
          onAdd={(name) => addSubcategory(category, name)}
          onAdded={setSubcategory}
        />
      </View>

      <Text style={styles.label}>颜色（可选）</Text>
      <View style={styles.colorRow}>
        {COLOR_OPTIONS.map((color, index) => (
          <Pressable
            key={color.name}
            accessibilityRole="button"
            accessibilityLabel={color.name}
            accessibilityState={{ selected: colorIndex === index }}
            onPress={() => setColorIndex(index)}
            style={[
              styles.colorDot,
              { backgroundColor: color.hex },
              colorIndex === index ? styles.colorDotSelected : null,
            ]}
          />
        ))}
      </View>

      <Text style={styles.label}>季节（可选）</Text>
      <View style={styles.chipRow}>
        {ALL_SEASONS.map((label) => (
          <Chip key={label} label={label} selected={seasons.includes(label)} onPress={toggleSeason} variant="soft" />
        ))}
      </View>

      <Text style={styles.label}>购入价格（可选）</Text>
      <View style={styles.priceField}>
        <Text style={styles.pricePrefix}>¥</Text>
        <TextInput
          value={priceText}
          onChangeText={(t) => setPriceText(t.replace(/[^0-9]/g, ''))}
          placeholder="1299"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          style={styles.priceInput}
        />
      </View>

      <Text style={styles.label}>品牌（可选）</Text>
      <TextInput
        value={brand}
        onChangeText={setBrand}
        placeholder="比如：某品牌"
        placeholderTextColor={colors.textMuted}
        style={styles.textField}
      />

      <Text style={styles.label}>购入日期（可选）</Text>
      <TextInput
        value={purchaseDate}
        onChangeText={setPurchaseDate}
        placeholder="2026-01-01"
        placeholderTextColor={colors.textMuted}
        style={styles.textField}
      />

      {category === '首饰' ? (
        <>
          <Text style={styles.label}>材质（可选）</Text>
          <TextInput
            value={material}
            onChangeText={setMaterial}
            placeholder="金 / 银 / 珍珠 / 宝石"
            placeholderTextColor={colors.textMuted}
            style={styles.textField}
          />
        </>
      ) : null}

      <Text style={styles.label}>存放状态</Text>
      <View style={styles.chipRow}>
        {ALL_STATUSES.map((label) => (
          <Chip key={label} label={label} selected={status === label} onPress={(l) => setStatus(l as ItemStatus)} variant="soft" />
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
        <ExpectedReturnField value={expectedReturn} onChange={setExpectedReturn} />
      ) : null}

      <Text style={styles.label}>备注（可选）</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="想记下来的小事"
        placeholderTextColor={colors.textMuted}
        style={styles.textField}
        multiline
      />

      <PressableScale onPress={save} style={styles.saveWrap}>
        <LinearGradient
          colors={colors.gradientButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.saveButton}
        >
          <Text style={styles.saveButtonText}>{saving ? '保存中…' : submitLabel}</Text>
        </LinearGradient>
      </PressableScale>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  content: { paddingHorizontal: 20 },
  incompleteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.cardSmall,
    padding: 14,
    marginTop: 8,
  },
  incompleteBannerText: {
    flex: 1,
    fontSize: 13,
    color: colors.primaryDeep,
    lineHeight: 19,
  },
  photoArea: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primarySofter,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 8,
  },
  photoPreviewWrap: { alignSelf: 'center', marginBottom: 12 },
  photoPreview: { width: 120, height: 140, borderRadius: radius.cardSmall },
  photoRemove: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(43,35,38,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActions: { flexDirection: 'row', justifyContent: 'space-evenly' },
  photoAction: { alignItems: 'center', gap: 6, paddingVertical: 6, minWidth: 96 },
  photoActionText: { fontSize: 14, color: colors.primaryDeep },
  photoHint: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
  },
  label: { fontSize: 15, fontWeight: '600', color: colors.text, marginTop: 20, marginBottom: 10 },
  textField: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 48,
    paddingHorizontal: 18,
    fontSize: 15,
    color: colors.text,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  colorRow: { flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  colorDotSelected: {
    borderColor: colors.primary,
    borderWidth: 2.5,
    transform: [{ scale: 1.12 }],
  },
  priceField: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.chipBackground,
    borderRadius: radius.input,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  pricePrefix: { fontSize: 15, color: colors.textSecondary, marginRight: 4 },
  priceInput: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 0 },
  saveWrap: { marginTop: 28 },
  saveButton: {
    borderRadius: radius.input,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
});
