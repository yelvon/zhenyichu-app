import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DEMO_OUTFITS } from '../../src/data/demoItems';
import { colors, radius, softShadow, spacing } from '../../src/theme';

/** 穿搭页占位：先展示今日穿搭卡，组合（Look）与穿搭日历在 P1 做 */
export default function OutfitsScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Text style={styles.title}>穿搭</Text>
      <LinearGradient
        colors={colors.gradientHero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <Text style={styles.cardTitle}>{DEMO_OUTFITS[0].title}</Text>
        <Text style={styles.cardItems}>{DEMO_OUTFITS[0].items}</Text>
      </LinearGradient>
      <View style={styles.placeholder}>
        <Text style={styles.placeholderTitle}>穿搭组合（Look）马上就来</Text>
        <Text style={styles.placeholderText}>
          把几件单品组一套、按日记到穿搭日历里，正在排期中。先在衣橱里把单品建好档吧。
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
  card: {
    borderRadius: radius.card,
    padding: 18,
    marginTop: 18,
    minHeight: 150,
    ...softShadow,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  cardItems: { fontSize: 14, color: colors.textSecondary, marginTop: 12, lineHeight: 21 },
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
