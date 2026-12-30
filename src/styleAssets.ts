/**
 * 风格包资产图：全部本地打包（assets/styles/），纯离线。
 * 来源：leader 效果图资产包裁切压缩（主视觉取效果图无文字区域、
 * 分类图取 categories.webp 四格切分、首饰取法式主视觉首饰区），每张 <150KB。
 * 加新风格包时在此补 hero/preview 两张图即可。
 */
import { STYLE_IMAGES } from './styleImages';
import type { ImageSource } from 'expo-image';
import type { ThemeId } from './theme';

export interface StyleAssets { hero: ImageSource; preview: ImageSource; }
export const STYLE_ASSETS: Record<ThemeId, StyleAssets> = {
  french: {
    hero: { uri: STYLE_IMAGES['hero-french.jpg'] },
    preview: { uri: STYLE_IMAGES['preview-french.jpg'] },
  },
  romantic: {
    hero: { uri: STYLE_IMAGES['hero-romantic.jpg'] },
    preview: { uri: STYLE_IMAGES['preview-romantic.jpg'] },
  },
  macaron: {
    hero: { uri: STYLE_IMAGES['hero-macaron.jpg'] },
    preview: { uri: STYLE_IMAGES['preview-macaron.jpg'] },
  },
};
/** 一级分类入口图：每套风格一张四格生图切分（左上服装/右上鞋子/左下包包/右下首饰），随风格切换；自定义分类无图走色卡 */
export const CATEGORY_IMAGES: Record<ThemeId, Record<string, ImageSource>> = {
  french: {
    服装: { uri: STYLE_IMAGES['cat-french-clothes.jpg'] },
    鞋子: { uri: STYLE_IMAGES['cat-french-shoes.jpg'] },
    包包: { uri: STYLE_IMAGES['cat-french-bags.jpg'] },
    首饰: { uri: STYLE_IMAGES['cat-french-jewelry.jpg'] },
  },
  romantic: {
    服装: { uri: STYLE_IMAGES['cat-romantic-clothes.jpg'] },
    鞋子: { uri: STYLE_IMAGES['cat-romantic-shoes.jpg'] },
    包包: { uri: STYLE_IMAGES['cat-romantic-bags.jpg'] },
    首饰: { uri: STYLE_IMAGES['cat-romantic-jewelry.jpg'] },
  },
  macaron: {
    服装: { uri: STYLE_IMAGES['cat-macaron-clothes.jpg'] },
    鞋子: { uri: STYLE_IMAGES['cat-macaron-shoes.jpg'] },
    包包: { uri: STYLE_IMAGES['cat-macaron-bags.jpg'] },
    首饰: { uri: STYLE_IMAGES['cat-macaron-jewelry.jpg'] },
  },
};
