/**
 * 珍衣橱风格包系统 — 三套风格用户自选，B 法式优雅为默认。
 * 每套 = 配色 token + 资产图（见 src/styleAssets.ts）；加新风格包：
 * 在 THEMES 追加一项 + 在 styleAssets 补 hero/preview 图即可，页面无需改。
 * 选择存本机 meta 表（ThemeContext），纯离线、不进备份。
 * 小红书层级：白底基调，品牌红克制使用（底栏选中/关键按钮/角标）。
 */
export interface ThemeColors {
  primary: string; primaryDeep: string; primarySoft: string; primarySofter: string;
  gradientHero: readonly [string, string, string];
  gradientButton: readonly [string, string];
  background: string; warmBackground: string; card: string;
  text: string; textSecondary: string; textMuted: string;
  chipBackground: string; inputBackground: string; borderSoft: string; shadow: string;
  /** 品牌红：克制使用（底栏选中、主按钮、提醒） */
  brandRed: string;
  /** 风格点缀色（B 金箔 / A 奶油金 / C 彩色点缀） */
  accent: string;
}
export type ThemeId = 'french' | 'romantic' | 'macaron';
export interface ThemeOption { id: ThemeId; label: string; tagline: string; colors: ThemeColors; }
export const THEMES: ThemeOption[] = [
  { id: 'french', label: '法式优雅', tagline: '象牙白 · 灰玫瑰 · 金箔', colors: {
    primary: '#A85D68', primaryDeep: '#8C4653', primarySoft: '#F3E4E1', primarySofter: '#FAF3F0',
    gradientHero: ['#F7EDE6', '#F3E4E1', '#FBF6F1'], gradientButton: ['#B96A74', '#9E525E'],
    background: '#FFFCF9', warmBackground: '#FAF4EE', card: '#FFFFFF',
    text: '#3D2A2C', textSecondary: '#8A6F6B', textMuted: '#BBA39C',
    chipBackground: '#F6EBE6', inputBackground: '#F5EFEA', borderSoft: '#EDDDD4', shadow: '#A85D68',
    brandRed: '#C2434F', accent: '#C6A15B' } },
  { id: 'romantic', label: '浪漫柔粉', tagline: '腮红粉 · 奶油', colors: {
    primary: '#E58AA5', primaryDeep: '#CE6B8C', primarySoft: '#FBE7EE', primarySofter: '#FFF6F8',
    gradientHero: ['#FBDCE7', '#FDEBF1', '#FFF7F3'], gradientButton: ['#E58AA5', '#D97B9B'],
    background: '#FFFFFF', warmBackground: '#FFF9F6', card: '#FFFFFF',
    text: '#3A2A30', textSecondary: '#96737F', textMuted: '#C0A3AD',
    chipBackground: '#FCEBF1', inputBackground: '#FAF2F1', borderSoft: '#F6DEE6', shadow: '#E58AA5',
    brandRed: '#E0485F', accent: '#D9B380' } },
  { id: 'macaron', label: '马卡龙', tagline: '软萌彩色渐变', colors: {
    primary: '#F2789F', primaryDeep: '#E14E7E', primarySoft: '#FDE3EC', primarySofter: '#FFF5F8',
    gradientHero: ['#FFD9E4', '#FFE9D6', '#DFF3E4'], gradientButton: ['#FF6B8A', '#F2789F'],
    background: '#FFFFFF', warmBackground: '#FFFBF7', card: '#FFFFFF',
    text: '#382A30', textSecondary: '#8F7480', textMuted: '#BCA6AF',
    chipBackground: '#FDEBF2', inputBackground: '#F8F3F5', borderSoft: '#F8DCE6', shadow: '#F2789F',
    brandRed: '#FF2442', accent: '#7FC8A9' } },
];
export const DEFAULT_THEME_ID: ThemeId = 'french';
/** 旧四色主题 id 迁移：莓果粉→浪漫柔粉，其余→法式优雅默认 */
export const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  berry: 'romantic', lavender: 'french', mint: 'macaron', cocoa: 'french',
};
export function themeColors(id: ThemeId): ThemeColors {
  return (THEMES.find((t) => t.id === id) ?? THEMES[0]).colors;
}
export const colors: ThemeColors = themeColors(DEFAULT_THEME_ID);
export const radius = { card: 20, cardSmall: 16, chip: 999, input: 999 };
export const spacing = { screenHorizontal: 20, sectionGap: 22, itemGap: 12 };
export function makeSoftShadow(theme: ThemeColors) {
  return { shadowColor: theme.shadow, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12, shadowRadius: 14, elevation: 3 } as const;
}
export const softShadow = makeSoftShadow(colors);
