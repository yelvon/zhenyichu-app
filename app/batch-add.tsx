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

import { AddCategory } from '../src/components/AddCategory';
import { Chip } from '../src/components/Chip';
import { useWardrobe } from '../src/context/WardrobeContext';
import {
  ALL_SEASONS,
  COLOR_OPTIONS,
  type Category,
  type Season,
  type WardrobeItem,
} from '../src/data/demoItems';
import { radius, spacing, type ThemeColors } from '../src/theme';
import { useTheme } from '../src/context/ThemeContext';

const MAX_PHOTOS = 100;

function currentSeason(): Season {
  const month = new Date().getMonth() + 1;
  if (month >= 3 && month <= 5) return '春';
  if (month >= 6 && month <= 8) return '夏';
  if (month >= 9 && month <= 11) return '秋';
  return '冬';
}

/**
 * 批量快速建档：相册多选一次导入，先只选类目，照片先行进衣橱，
 * 每件打「待完善」标记，名字/颜色/价格等之后逐件在编辑页补。
 * 照片只复制进本机沙盒，不联网。
 */
export default function BatchAddScreen() {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addItemsBatch, categories, subcategoriesOf, addCategory, addSubcategory } =
    useWardrobe();

  const [category, setCategory] = useState<Category>('服装');
  const [subcategory, setSubcategory] = useState<string>('大衣');
  const [seasons, setSeasons] = useState<Season[]>([currentSeason()]);
  const [namePrefix, setNamePrefix] = useState('');
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const subcategories = useMemo(
    () => subcategoriesOf(category),
    [subcategoriesOf, category],
  );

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
        ? prev.filter((entry) => entry !== season)
        : [...prev, season],
    );
  }, []);

  const pickPhotos = useCallback(async () => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        '需要相册权限',
        '去系统设置里打开相册权限后就能批量选照片啦。',
      );
      return;
    }
    const remaining = MAX_PHOTOS - photoUris.length;
    if (remaining <= 0) {
      Alert.alert('够多啦', `一次最多导入 ${MAX_PHOTOS} 张，先保存这批吧。`);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (!result.canceled && result.assets.length > 0) {
      setPhotoUris((prev) => {
        const seen = new Set(prev);
        const fresh: string[] = [];
        for (const asset of result.assets) {
          if (seen.has(asset.uri)) continue;
          seen.add(asset.uri);
          fresh.push(asset.uri);
        }
        return [...prev, ...fresh].slice(0, MAX_PHOTOS);
      });
    }
  }, [photoUris.length]);

  const removePhoto = useCallback((uri: string) => {
    setPhotoUris((prev) => prev.filter((entry) => entry !== uri));
  }, []);

  const save = useCallback(async () => {
    if (!subcategory) {
      Alert.alert(
        '还差二级类目',
        '这个类目下还没有二级类目，点「添加分类」加一个吧。',
      );
      return;
    }
    if (photoUris.length === 0) {
      Alert.alert('还没选照片', '先从相册多选几张照片，再保存进衣橱。');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const baseName = namePrefix.trim() || subcategory;
      const defaultColor =
        COLOR_OPTIONS.find((color) => color.name === '粉色') ??
        COLOR_OPTIONS[0];
      const stamp = Date.now();
      const entries = photoUris.map((uri, index) => {
        const item: WardrobeItem = {
          id: `item-${stamp}-${index}-${Math.random().toString(36).slice(2, 8)}`,
          name:
            photoUris.length > 1 ? `${baseName} ${index + 1}` : baseName,
          category,
          subcategory,
          colorName: defaultColor.name,
          gradient: defaultColor.gradient,
          price: 0,
          seasons: seasons.length > 0 ? seasons : [currentSeason()],
          status: '在家',
          tileHeight: 150 + (index % 4) * 18,
          incomplete: true,
        };
        return { item, pickedImageUri: uri };
      });
      const { added, failed } = await addItemsBatch(entries);
      setPhotoUris([]);
      Alert.alert(
        failed > 0 ? '批量导入完成（有失败）' : '批量导入完成',
        `成功 ${added} 件${failed > 0 ? `，失败 ${failed} 件` : ''}。导入的单品都打了「待完善」标记，在衣橱页点「待完善」筛选，就能集中逐件补名字和颜色啦。`,
        [
          {
            text: '去衣橱看看',
            onPress: () => router.replace('/(tabs)/wardrobe'),
          },
        ],
        { cancelable: false },
      );
    } catch {
      Alert.alert('导入没成功', '这批照片没能存到本机，再试一次吧。');
    } finally {
      setSaving(false);
    }
  }, [
    photoUris,
    saving,
    namePrefix,
    subcategory,
    category,
    seasons,
    addItemsBatch,
    router,
  ]);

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
        <Text style={styles.headerTitle}>批量快速建档</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.intro}>
          先选类目，再从相册多选照片，一次把一柜子衣服搬进珍衣橱。
          名字、颜色、价格不用现在填，之后逐件补就行。
        </Text>

        <Text style={styles.label}>类目</Text>
        <View style={styles.chipRow}>
          {categories.map((label) => (
            <Chip
              key={label}
              label={label}
              selected={category === label}
              onPress={onSelectCategory}
              variant="solid"
            />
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
            <Chip
              key={label}
              label={label}
              selected={subcategory === label}
              onPress={setSubcategory}
              variant="soft"
            />
          ))}
          <AddCategory
            placeholder={`在「${category}」下加二级，如：帽子`}
            onAdd={(name) => addSubcategory(category, name)}
            onAdded={setSubcategory}
          />
        </View>

        <Text style={styles.label}>季节（可多选）</Text>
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

        <Text style={styles.label}>名称前缀（可选）</Text>
        <TextInput
          value={namePrefix}
          onChangeText={setNamePrefix}
          placeholder={`不填就用「${subcategory} 1、${subcategory} 2…」`}
          placeholderTextColor={colors.textMuted}
          style={styles.textField}
        />

        <Text style={styles.label}>
          照片{photoUris.length > 0 ? `（已选 ${photoUris.length} 张）` : ''}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={pickPhotos}
          style={({ pressed }) => [
            styles.pickButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Ionicons name="images-outline" size={26} color={colors.primary} />
          <Text style={styles.pickButtonText}>
            {photoUris.length > 0 ? '继续从相册多选' : '从相册多选照片'}
          </Text>
        </Pressable>
        <Text style={styles.hint}>照片只存这台手机，不会上传</Text>

        {photoUris.length > 0 ? (
          <View style={styles.photoGrid}>
            {photoUris.map((uri) => (
              <View key={uri} style={styles.photoCell}>
                <Image
                  source={{ uri }}
                  style={styles.photoThumb}
                  contentFit="cover"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="移除这张照片"
                  onPress={() => removePhoto(uri)}
                  style={styles.photoRemove}
                >
                  <Ionicons name="close" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={save}
          style={({ pressed }) => [
            styles.saveWrap,
            photoUris.length === 0 ? styles.saveDisabled : null,
            pressed ? styles.pressed : null,
          ]}
        >
          <LinearGradient
            colors={colors.gradientButton}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.saveButton}
          >
            <Text style={styles.saveButtonText}>
              {saving
                ? '导入中…'
                : photoUris.length > 0
                  ? `把 ${photoUris.length} 件放进衣橱`
                  : '先选照片'}
            </Text>
          </LinearGradient>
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
  content: { paddingHorizontal: spacing.screenHorizontal },
  intro: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 21,
    marginTop: 6,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginTop: 20,
    marginBottom: 10,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  textField: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 48,
    paddingHorizontal: 18,
    fontSize: 15,
    color: colors.text,
  },
  pickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primarySofter,
    borderRadius: radius.card,
    minHeight: 64,
  },
  pickButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primaryDeep,
  },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
  },
  photoCell: { width: '31%' },
  photoThumb: { width: '100%', height: 110, borderRadius: radius.cardSmall },
  photoRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(43,35,38,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveWrap: { marginTop: 28 },
  saveDisabled: { opacity: 0.45 },
  saveButton: {
    borderRadius: radius.input,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  pressed: { opacity: 0.75 },
});
