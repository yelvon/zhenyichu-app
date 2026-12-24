/**
 * 珍衣橱设计令牌 — 小红书社交风（定版，见 docs/REQUIREMENTS.md 第 6 节）
 * 白底留白、浅色块、大圆角、胶囊 chip、柔和阴影。
 * 主题换肤：四套配色同结构，页面通过 useTheme() 取当前配色，
 * 选择存本机 meta 表（见 src/context/ThemeContext.tsx），不联网。
 */

export interface ThemeColors {
  primary: string;
  primaryDeep: string;
  primarySoft: string;
  primarySofter: string;
  gradientHero: readonly [string, string, string];
  gradientButton: readonly [string, string];
  background: string;
  warmBackground: string;
  card: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  chipBackground: string;
  inputBackground: string;
  borderSoft: string;
  shadow: string;
}

export type ThemeId = 'berry' | 'lavender' | 'mint' | 'cocoa';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  colors: ThemeColors;
}

export const THEMES: ThemeOption[] = [
  {
    id: 'berry',
    label: '莓果粉',
    colors: {
      primary: '#E75480',
      primaryDeep: '#D6336C',
      primarySoft: '#FCE7EE',
      primarySofter: '#FFF5F8',
      gradientHero: ['#FBDCE6', '#FCE9EF', '#FFF3F6'],
      gradientButton: ['#E75480', '#F0779B'],
      background: '#FFFFFF',
      warmBackground: '#FFFBFC',
      card: '#FFFFFF',
      text: '#2B2326',
      textSecondary: '#8A737A',
      textMuted: '#B79CA4',
      chipBackground: '#FDEDF2',
      inputBackground: '#F7F3F4',
      borderSoft: '#F6DEE6',
      shadow: '#E75480',
    },
  },
  {
    id: 'lavender',
    label: '薰衣草紫',
    colors: {
      primary: '#8B6FC7',
      primaryDeep: '#6D4FA8',
      primarySoft: '#EFE9FA',
      primarySofter: '#F8F5FD',
      gradientHero: ['#E4D9F7', '#EFE9FA', '#F7F3FD'],
      gradientButton: ['#8B6FC7', '#A98AD8'],
      background: '#FFFFFF',
      warmBackground: '#FCFBFE',
      card: '#FFFFFF',
      text: '#28222E',
      textSecondary: '#7E7488',
      textMuted: '#ABA0B8',
      chipBackground: '#F1EBFA',
      inputBackground: '#F5F3F8',
      borderSoft: '#E6DCF5',
      shadow: '#8B6FC7',
    },
  },
  {
    id: 'mint',
    label: '薄荷绿',
    colors: {
      primary: '#2FA98C',
      primaryDeep: '#1F8468',
      primarySoft: '#E2F4EE',
      primarySofter: '#F2FAF7',
      gradientHero: ['#CDEEE2', '#E2F4EE', '#F1FAF6'],
      gradientButton: ['#2FA98C', '#4FC3A6'],
      background: '#FFFFFF',
      warmBackground: '#FBFEFD',
      card: '#FFFFFF',
      text: '#212B28',
      textSecondary: '#6E827B',
      textMuted: '#9DB5AD',
      chipBackground: '#E6F5F0',
      inputBackground: '#F2F6F4',
      borderSoft: '#D3ECE3',
      shadow: '#2FA98C',
    },
  },
  {
    id: 'cocoa',
    label: '可可奶茶',
    colors: {
      primary: '#B07A4F',
      primaryDeep: '#8F5E38',
      primarySoft: '#F6EBE0',
      primarySofter: '#FCF7F1',
      gradientHero: ['#EFDFCC', '#F6EBE0', '#FBF5ED'],
      gradientButton: ['#B07A4F', '#C79568'],
      background: '#FFFFFF',
      warmBackground: '#FEFCFA',
      card: '#FFFFFF',
      text: '#2E2620',
      textSecondary: '#8A7A6C',
      textMuted: '#B8A695',
      chipBackground: '#F7EEE3',
      inputBackground: '#F7F3EF',
      borderSoft: '#EDDFCE',
      shadow: '#B07A4F',
    },
  },
];

export const DEFAULT_THEME_ID: ThemeId = 'berry';

export function themeColors(id: ThemeId): ThemeColors {
  return (THEMES.find((theme) => theme.id === id) ?? THEMES[0]).colors;
}

/** 默认配色（莓果粉）；页面运行时用 useTheme() 取当前主题 */
export const colors: ThemeColors = themeColors(DEFAULT_THEME_ID);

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

/** 柔和阴影（不用生硬描边堆叠），颜色随主题走 */
export function makeSoftShadow(theme: ThemeColors) {
  return {
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 3,
  } as const;
}

/** 默认主题阴影；动态样式里用 makeSoftShadow(colors) */
export const softShadow = makeSoftShadow(colors);
