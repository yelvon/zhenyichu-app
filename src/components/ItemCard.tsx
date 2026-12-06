import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { colors, radius, softShadow } from '../theme';

/**
 * 瀑布流单品卡。按列表性能规则：只接收原始类型 props（字符串/数字），
 * memo 浅比较才能生效；图片用 expo-image（列表图优化规则）。
 * 无照片时用渐变块 + 品类文字占位，绝不引用外网图片。
 */
interface ItemCardProps {
  name: string;
  subcategory: string;
  price: number;
  status: string;
  seasonsLabel: string;
  gradientFrom: string;
  gradientTo: string;
  tileHeight: number;
  imageUri?: string;
}

export const ItemCard = memo(function ItemCard({
  name,
  subcategory,
  price,
  status,
  seasonsLabel,
  gradientFrom,
  gradientTo,
  tileHeight,
  imageUri,
}: ItemCardProps) {
  return (
    <View style={styles.card}>
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={[styles.media, { height: tileHeight }]}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <LinearGradient
          colors={[gradientFrom, gradientTo]}
          style={[styles.media, styles.placeholder, { height: tileHeight }]}
        >
          <Text style={styles.placeholderText}>{subcategory}</Text>
        </LinearGradient>
      )}
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {name}
        </Text>
        <Text style={styles.meta}>
          ¥{price} · {status}
        </Text>
        <Text style={styles.meta}>{seasonsLabel}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: 'hidden',
    marginBottom: 12,
    ...softShadow,
  },
  media: {
    width: '100%',
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: {
    fontSize: 22,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
    letterSpacing: 4,
  },
  body: { paddingHorizontal: 12, paddingVertical: 10 },
  name: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
});
