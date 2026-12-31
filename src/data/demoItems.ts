/**
 * 单品数据模型 + 演示数据。
 *
 * ⚠️ 本文件里的 DEMO_ITEMS 是演示数据，只用于第一版 UI 预览和联调，
 * 不是用户的真实衣橱。在「我的」页点「清空演示数据」即可一键清掉
 * （见 WardrobeContext.clearDemoItems），真实使用时应从空衣橱开始。
 * 组件里不要散落示例数据，统一从这里取。
 */

/** 一级类目：内置四类 + 用户手动添加的自定义类目（存本机 custom_categories 表） */
export type Category = string;

export type Season = '春' | '夏' | '秋' | '冬';

export type ItemStatus = '在家' | '换季收纳' | '送洗中' | '维修中' | '借出';

export interface WardrobeItem {
  id: string;
  name: string;
  category: Category;
  subcategory: string;
  /** 展示用主色名，如「驼色」 */
  colorName: string;
  /** 占位渐变（无照片时用纯色/渐变块 + 品类文字，不引用任何外网图片） */
  gradient: readonly [string, string];
  price: number;
  seasons: Season[];
  status: ItemStatus;
  /** 品牌（可选） */
  brand?: string;
  /** 购入日期 YYYY-MM-DD（可选） */
  purchaseDate?: string;
  /** 备注（可选） */
  note?: string;
  /** 首饰材质等补充（可选，如金/银/珍珠） */
  material?: string;
  /** 换季收纳箱号（status=换季收纳 时用） */
  storageBox?: string;
  /** 借给谁（status=借出 时用） */
  lentTo?: string;
  /** 当前状态起始日 YYYY-MM-DD（改状态时自动记当天） */
  statusSince?: string;
  /** 预计取回日 YYYY-MM-DD（status=送洗中/维修中/借出 时用） */
  expectedReturn?: string;
  /**
   * 照片相对路径（相对 App documentDirectory，如 photos/xxx.jpg）。
   * 数据库只存这个相对路径；演示数据没有照片，走渐变占位。
   */
  photoPath?: string;
  /** 展示用绝对 URI，由 photoPath 在本机拼出，不入库 */
  imageUri?: string;
  /** 瀑布流不等高：占位块高度（px） */
  tileHeight: number;
  /** 批量快速建档的待完善标记：编辑保存后自动去掉 */
  incomplete?: boolean;
  isDemo?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

/** 穿搭组合（Look）：多件单品组一套，同样只存本机 SQLite */
export interface Outfit {
  id: string;
  name: string;
  itemIds: string[];
  createdAt: number;
  updatedAt: number;
}

export const CATEGORIES: Category[] = ['服装', '鞋子', '包包', '首饰'];

/** 二级类目按一级类目分组；筛选时必须精确匹配 subcategory */
export const SUBCATEGORIES: Record<string, string[]> = {
  服装: ['大衣', '外套', '毛衣', '连衣裙', '上衣', '裤子', '裙子', '帽子', '围巾', '手套', '家居服', '礼服', '泳装', '内衣'],
  鞋子: ['高跟鞋', '单鞋', '运动鞋', '靴子', '凉鞋', '拖鞋'],
  包包: ['手提包', '斜挎包', '托特包', '钱包', '双肩包', '手拿包'],
  首饰: ['项链', '耳饰', '手链', '戒指', '手镯', '胸针', '发饰'],
};

/**
 * 用户手动添加的分类：parent 为空字符串 = 自定义一级类目；
 * parent 为一级类目名 = 该类目下的自定义二级类目。只存本机。
 */
export interface CustomCategory {
  id: string;
  parent: string;
  name: string;
  createdAt: number;
}

export const ALL_SEASONS: Season[] = ['春', '夏', '秋', '冬'];

export const ALL_STATUSES: ItemStatus[] = ['在家', '换季收纳', '送洗中', '维修中', '借出'];

/** 需要「取回」的状态：可填预计取回日并本地提醒 */
export const RETURN_STATUSES: ItemStatus[] = ['送洗中', '维修中', '借出'];

/** 首饰凭证类型 */
export type DocumentKind = '证书' | '发票' | '其他';

export const DOCUMENT_KINDS: DocumentKind[] = ['证书', '发票', '其他'];

/**
 * 首饰凭证（证书/发票照片），挂在具体首饰单品下，一件一份。
 * 照片复制进 App 沙盒，库里只存相对路径；保险箱 PIN 只防随手翻看，
 * 照片文件本身不加密。
 */
export interface ItemDocument {
  id: string;
  itemId: string;
  kind: DocumentKind;
  /** 照片相对路径（相对 App documentDirectory） */
  photoPath: string;
  /** 展示用绝对 URI，不入库 */
  imageUri?: string;
  note?: string;
  createdAt: number;
}

/**
 * 穿着记录一条：某件单品在某天穿过。
 * 整套 Look 记录时每件单品各一条、共用 outfitId。
 * 穿着次数/上次穿着从这张表实时算（见 src/lib/wear.ts），不存冗余字段。
 */
export interface WearLogEntry {
  id: string;
  itemId: string;
  /** 经整套 Look 记录时填组合 id；单品页单独记录时为空 */
  outfitId?: string;
  /** 穿着日期 YYYY-MM-DD（本地日期） */
  wornDate: string;
  createdAt: number;
}

export interface ColorOption {
  name: string;
  hex: string;
  gradient: readonly [string, string];
}

export const COLOR_OPTIONS: ColorOption[] = [
  { name: '驼色', hex: '#C8A165', gradient: ['#E3C491', '#C8A165'] },
  { name: '黑色', hex: '#2B2326', gradient: ['#5A5054', '#2B2326'] },
  { name: '白色', hex: '#FFFFFF', gradient: ['#FDFBF9', '#EDE6E1'] },
  { name: '米色', hex: '#E8DCC8', gradient: ['#F3EAD9', '#E0D0B4'] },
  { name: '灰色', hex: '#A8A3A6', gradient: ['#CFCACC', '#A8A3A6'] },
  { name: '粉色', hex: '#F2A7BC', gradient: ['#FBD3DE', '#F2A7BC'] },
  { name: '红色', hex: '#C93A4B', gradient: ['#E06877', '#C93A4B'] },
  { name: '金色', hex: '#D4AF37', gradient: ['#EBD48A', '#D4AF37'] },
];

const demo = (
  item: Omit<WardrobeItem, 'isDemo'>,
): WardrobeItem => ({ ...item, isDemo: true });

export const DEMO_ITEMS: WardrobeItem[] = [
  demo({ id: 'demo-1', name: '驼色羊毛大衣', category: '服装', subcategory: '大衣', colorName: '驼色', gradient: ['#E3C491', '#C8A165'], price: 1899, seasons: ['秋', '冬'], status: '在家', tileHeight: 220 }),
  demo({ id: 'demo-2', name: '米白系带长大衣', category: '服装', subcategory: '大衣', colorName: '米色', gradient: ['#F3EAD9', '#E0D0B4'], price: 1299, seasons: ['秋', '冬'], status: '换季收纳', storageBox: '2号箱', tileHeight: 210 }),
  demo({ id: 'demo-3', name: '粉色针织毛衣', category: '服装', subcategory: '毛衣', colorName: '粉色', gradient: ['#FBD3DE', '#F2A7BC'], price: 399, seasons: ['秋', '冬'], status: '在家', tileHeight: 180 }),
  demo({ id: 'demo-4', name: '酒红百褶裙', category: '服装', subcategory: '裙子', colorName: '红色', gradient: ['#E06877', '#8E2434'], price: 499, seasons: ['春', '秋', '冬'], status: '在家', tileHeight: 200 }),
  demo({ id: 'demo-5', name: '米白小香风短外套', category: '服装', subcategory: '外套', colorName: '米色', gradient: ['#F3EAD9', '#D9C4A5'], price: 759, seasons: ['春', '秋'], status: '在家', tileHeight: 190 }),
  demo({ id: 'demo-6', name: '浅蓝长袖衬衫', category: '服装', subcategory: '上衣', colorName: '蓝色', gradient: ['#D6E6F5', '#9DBEDD'], price: 299, seasons: ['春', '夏', '秋'], status: '在家', tileHeight: 175 }),
  demo({ id: 'demo-7', name: '米色高腰阔腿裤', category: '服装', subcategory: '裤子', colorName: '米色', gradient: ['#EFE3D2', '#D9C4A5'], price: 429, seasons: ['春', '夏', '秋'], status: '在家', tileHeight: 205 }),
  demo({ id: 'demo-8', name: '白色碎花连衣裙', category: '服装', subcategory: '连衣裙', colorName: '白色', gradient: ['#FBF7F2', '#EFE6DA'], price: 529, seasons: ['春', '夏'], status: '在家', tileHeight: 220 }),
  demo({ id: 'demo-9', name: '鼠尾草绿针织开衫', category: '服装', subcategory: '毛衣', colorName: '绿色', gradient: ['#DCE8D8', '#A8BFA5'], price: 359, seasons: ['春', '秋'], status: '在家', tileHeight: 180 }),
  demo({ id: 'demo-10', name: '裸色尖头高跟鞋', category: '鞋子', subcategory: '高跟鞋', colorName: '裸色', gradient: ['#F7E8DC', '#E0C3AC'], price: 399, seasons: ['春', '夏', '秋'], status: '在家', tileHeight: 160 }),
  demo({ id: 'demo-11', name: '棕色乐福鞋', category: '鞋子', subcategory: '单鞋', colorName: '棕色', gradient: ['#D9B48F', '#9A6B45'], price: 649, seasons: ['春', '秋', '冬'], status: '在家', tileHeight: 165 }),
  demo({ id: 'demo-12', name: '焦糖色手提包', category: '包包', subcategory: '手提包', colorName: '焦糖色', gradient: ['#E3B98A', '#B97F4E'], price: 689, seasons: ['春', '夏', '秋', '冬'], status: '在家', tileHeight: 185 }),
  demo({ id: 'demo-13', name: '米白托特包', category: '包包', subcategory: '托特包', colorName: '米色', gradient: ['#F0E2CC', '#D8BE96'], price: 599, seasons: ['春', '夏', '秋', '冬'], status: '在家', tileHeight: 185 }),
  demo({ id: 'demo-14', name: '珍珠项链', category: '首饰', subcategory: '项链', colorName: '白色', gradient: ['#FBF3EC', '#EAD9C8'], price: 459, seasons: ['春', '夏', '秋', '冬'], status: '在家', material: '珍珠', tileHeight: 170 }),
];

/** 演示穿搭：冬日约会 ¥3885 / 通勤气质 ¥2136 / 春日出游 ¥1946，id 带 demo- 前缀便于清除与备份隔离 */
export const DEMO_OUTFITS_SEED: Outfit[] = [
  { id: 'demo-outfit-1', name: '冬日约会', itemIds: ['demo-1', 'demo-3', 'demo-4', 'demo-10', 'demo-12'], createdAt: 0, updatedAt: 0 },
  { id: 'demo-outfit-2', name: '通勤气质', itemIds: ['demo-5', 'demo-6', 'demo-7', 'demo-11'], createdAt: 0, updatedAt: 0 },
  { id: 'demo-outfit-3', name: '春日出游', itemIds: ['demo-8', 'demo-9', 'demo-13', 'demo-14'], createdAt: 0, updatedAt: 0 },
];

export const isDemoOutfitId = (id: string): boolean => id.startsWith('demo-outfit-');
