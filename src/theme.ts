/**
 * 珍衣橱设计令牌 — 小红书社交风（定版，见 docs/REQUIREMENTS.md 第 6 节）
 * 白底留白、莓果粉主色、浅粉色块、大圆角、胶囊 chip、柔和阴影。
 */
export const colors = {
  primary: '#E75480', // 莓果粉（品牌主色）
  primaryDeep: '#D6336C',
  primarySoft: '#FCE7EE', // 浅粉色块
  primarySofter: '#FFF5F8', // 更浅的粉（卡片底）
  gradientHero: ['#FBDCE6', '#FCE9EF', '#FFF3F6'] as const,
  gradientButton: ['#E75480', '#F0779B'] as const,
  background: '#FFFFFF',
  warmBackground: '#FFFBFC',
  card: '#FFFFFF',
  text: '#2B2326',
  textSecondary: '#8A737A', // 灰粉次要文字
  textMuted: '#B79CA4',
  chipBackground: '#FDEDF2',
  inputBackground: '#F7F3F4',
  borderSoft: '#F6DEE6',
  shadow: '#E75480',
};

export const radius = {
  card: 20,
  cardSmall: 16,
  chip: 999,
  input: 999,
};

export const spacing = {
  screenHorizontal: 20,
  sectionGap: 22,
  itemGap: 12,
};

/** 柔和粉色阴影（不用生硬描边堆叠） */
export const softShadow = {
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.12,
  shadowRadius: 14,
  elevation: 3,
} as const;
