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
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../src/components/Chip';
import { useWardrobe } from '../src/context/WardrobeContext';
import {
  ALL_SEASONS,
  ALL_STATUSES,
  CATEGORIES,
  COLOR_OPTIONS,
  SUBCATEGORIES,
  type Category,
  type ItemStatus,
  type Season,
} from '../src/data/demoItems';
import { colors, radius } from '../src/theme';

export default function AddItemScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addItem } = useWardrobe();

  const [imageUri, setImageUri] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('服装');
  const [subcategory, setSubcategory] = useState<string>('大衣');
  const [colorIndex, setColorIndex] = useState(0);
  const [seasons, setSeasons] = useState<Season[]>(['秋']);
  const [priceText, setPriceText] = useState('');
  const [status, setStatus] = useState<ItemStatus>('在家');

  const subcategories = useMemo(() => SUBCATEGORIES[category], [category]);

  const onSelectCategory = useCallback((label: string) => {
    const next = label as Category;
    setCategory(next);
    setSubcategory(SUBCATEGORIES[next][0]);
  }, []);

  const toggleSeason = useCallback((label: string) => {
    const season = label as Season;
    setSeasons((prev) =>
      prev.includes(season)
        ? prev.filter((s) => s !== season)
        : [...prev, season],
    );
  }, []);

  /** 相册选图：没权限时友好提示，不崩溃、不用系统默认报错 */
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
      setImageUri(result.assets[0].uri);
    }
  }, []);

  /** 拍照：没权限时友好提示 */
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
      setImageUri(result.assets[0].uri);
    }
  }, []);

  const save = useCallback(() => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('还差一个名字', '给这件单品起个名字吧，比如「驼色长款大衣」。');
      return;
    }
    const color = COLOR_OPTIONS[colorIndex];
    addItem({
      id: `item-${Date.now()}`,
      name: trimmed,
      category,
      subcategory,
      colorName: color.name,
      gradient: color.gradient,
      price: Number.parseInt(priceText, 10) || 0,
      seasons: seasons.length > 0 ? seasons : ['春'],
      status,
      imageUri,
      // 瀑布流不等高：按名字长度给一个稳定的伪随机高度
      tileHeight: 150 + (trimmed.length % 4) * 18,
    });
    router.replace('/(tabs)/wardrobe');
  }, [addItem, category, subcategory, colorIndex, name, priceText, seasons, status, imageUri, router]);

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
        <Pressable accessibilityRole="button" onPress={save}>
          <Text style={styles.headerSave}>保存</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.photoArea}>
          {imageUri ? (
            <View style={styles.photoPreviewWrap}>
              <Image
                source={{ uri: imageUri }}
                style={styles.photoPreview}
                contentFit="cover"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="删除照片"
                onPress={() => setImageUri(undefined)}
                style={styles.photoRemove}
              >
                <Ionicons name="close" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          ) : null}
          <View style={styles.photoActions}>
            <Pressable
              accessibilityRole="button"
              onPress={takePhoto}
              style={styles.photoAction}
            >
              <Ionicons name="camera-outline" size={30} color={colors.primary} />
              <Text style={styles.photoActionText}>拍照</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={pickFromLibrary}
              style={styles.photoAction}
            >
              <Ionicons name="images-outline" size={30} color={colors.primary} />
              <Text style={styles.photoActionText}>从相册选择</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.label}>名称</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="比如：驼色长款大衣"
          placeholderTextColor={colors.textMuted}
          style={styles.textField}
        />

        <Text style={styles.label}>类目</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((label) => (
            <Chip
              key={label}
              label={label}
              selected={category === label}
              onPress={onSelectCategory}
              variant="solid"
            />
          ))}
        </View>

        <Text style={styles.label}>二级类目</Text>
        <View style={styles.chipRow}>
          {subcategories.map((label) => (
            <Chip
              key={label}
              label={label}
              selected={subcategory === label}
              onPress={setSubcategory}
              variant="soft"
            />
          ))}
        </View>

        <Text style={styles.label}>颜色</Text>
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

        <Text style={styles.label}>季节</Text>
        <View style={styles.chipRow}>
          {ALL_SEASONS.map((label) => (
            <Chip
              key={label}
              label={label}
              selected={seasons.includes(label)}
              onPress={toggleSeason}
              variant="soft"
            />
          ))}
        </View>

        <Text style={styles.label}>购入价格</Text>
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

        <Text style={styles.label}>存放状态</Text>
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

        <Pressable accessibilityRole="button" onPress={save} style={styles.saveWrap}>
          <LinearGradient
            colors={colors.gradientButton}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.saveButton}
          >
            <Text style={styles.saveButtonText}>保存到衣橱</Text>
          </LinearGradient>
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
  headerSave: { fontSize: 16, fontWeight: '600', color: colors.primary, paddingVertical: 10 },
  content: { paddingHorizontal: 20 },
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
    borderColor: '#E9DFE2',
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
