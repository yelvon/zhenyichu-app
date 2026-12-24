/**
 * 本地备份导出/导入：单个 JSON 文件，单品数据 + 照片 base64 内嵌。
 * 导出经系统分享面板由用户自己保存/发送；导入由用户自己选文件。
 * 全程本地文件，无任何云端环节。
 *
 * 备份格式 v1：
 * {
 *   app: 'zhenyichu', version: 1, exportedAt: ISO 时间,
 *   items: [{ ...单品全部字段, photoBase64?: string, photoExt?: string }],
 *   outfits: [{ id, name, itemIds, createdAt, updatedAt }],
 *   wearLog?: [{ id, itemId, outfitId?, wornDate, createdAt }]
 * }
 * wearLog 为后加的可选字段：旧备份没有它也能导入，版本号仍为 1。
 * 照片以 base64 内嵌在 JSON 里，导入时写回 App 沙盒 photos/ 并生成新相对路径。
 */
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import {
  CATEGORIES,
  type Outfit,
  type WardrobeItem,
  type WearLogEntry,
} from '../data/demoItems';
import { isValidISODate } from './dates';
import {
  deletePhotoFile,
  photoExtension,
  readPhotoBase64,
  writePhotoBase64,
} from './photos';

export interface BackupItem extends Omit<WardrobeItem, 'imageUri' | 'photoPath'> {
  photoBase64?: string;
  photoExt?: string;
}

export interface BackupFile {
  app: 'zhenyichu';
  version: 1;
  exportedAt: string;
  items: BackupItem[];
  outfits: Outfit[];
  /** 穿着记录（旧备份可能没有，导入时按空处理；合并导入按 id 去重） */
  wearLog?: WearLogEntry[];
}

/** 组装备份内容（照片读为 base64 内嵌） */
export async function buildBackup(
  items: WardrobeItem[],
  outfits: Outfit[],
  wearLog: WearLogEntry[] = [],
): Promise<BackupFile> {
  const backupItems: BackupItem[] = [];
  for (const item of items) {
    const { imageUri: _imageUri, photoPath, ...rest } = item;
    const photoBase64 = await readPhotoBase64(photoPath);
    backupItems.push({
      ...rest,
      photoBase64,
      photoExt: photoPath ? photoExtension(photoPath) : undefined,
    });
  }
  return {
    app: 'zhenyichu',
    version: 1,
    exportedAt: new Date().toISOString(),
    items: backupItems,
    outfits,
    wearLog,
  };
}

/** 导出：写 JSON 到本机缓存目录，再打开系统分享面板交给用户处置 */
export async function exportBackup(
  items: WardrobeItem[],
  outfits: Outfit[],
  wearLog: WearLogEntry[] = [],
): Promise<void> {
  const backup = await buildBackup(items, outfits, wearLog);
  const stamp = backup.exportedAt.slice(0, 10).replace(/-/g, '');
  const uri = `${FileSystem.cacheDirectory}zhenyichu-backup-${stamp}.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(backup), {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('这台设备暂时不能打开分享面板，备份文件已生成在本机缓存里。');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/json',
    dialogTitle: '保存珍衣橱备份',
    UTI: 'public.json',
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 校验备份文件结构，不对就抛错，绝不把脏数据写进数据库 */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('这个文件不是有效的备份（解析失败）。');
  }
  if (!isRecord(raw) || raw.app !== 'zhenyichu' || raw.version !== 1) {
    throw new Error('这个文件不是珍衣橱的备份文件。');
  }
  if (!Array.isArray(raw.items) || !Array.isArray(raw.outfits)) {
    throw new Error('备份文件内容不完整。');
  }
  for (const item of raw.items as unknown[]) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.category !== 'string' ||
      !(CATEGORIES as string[]).includes(item.category) ||
      typeof item.subcategory !== 'string' ||
      (item.statusSince !== undefined &&
        (typeof item.statusSince !== 'string' ||
          !isValidISODate(item.statusSince))) ||
      (item.incomplete !== undefined &&
        typeof item.incomplete !== 'boolean') ||
      (item.expectedReturn !== undefined &&
        (typeof item.expectedReturn !== 'string' ||
          !isValidISODate(item.expectedReturn)))
    ) {
      throw new Error('备份里有单品数据不完整，已停止导入。');
    }
  }
  for (const outfit of raw.outfits as unknown[]) {
    if (
      !isRecord(outfit) ||
      typeof outfit.id !== 'string' ||
      typeof outfit.name !== 'string' ||
      !Array.isArray(outfit.itemIds)
    ) {
      throw new Error('备份里有穿搭组合数据不完整，已停止导入。');
    }
  }
  if (raw.wearLog !== undefined) {
    if (!Array.isArray(raw.wearLog)) {
      throw new Error('备份里有穿着记录数据不完整，已停止导入。');
    }
    for (const entry of raw.wearLog as unknown[]) {
      if (
        !isRecord(entry) ||
        typeof entry.id !== 'string' ||
        typeof entry.itemId !== 'string' ||
        typeof entry.wornDate !== 'string' ||
        !isValidISODate(entry.wornDate) ||
        typeof entry.createdAt !== 'number' ||
        !Number.isFinite(entry.createdAt) ||
        (entry.outfitId !== undefined && typeof entry.outfitId !== 'string')
      ) {
        throw new Error('备份里有穿着记录数据不完整，已停止导入。');
      }
    }
  }
  return raw as unknown as BackupFile;
}

/**
 * 让用户选备份文件并读入校验。用户取消返回 null。
 * 只读用户亲手选的那个文件，不申请额外权限。
 */
export async function pickBackupFile(): Promise<BackupFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  const text = await FileSystem.readAsStringAsync(result.assets[0].uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  return parseBackup(text);
}

/**
 * 把备份里的照片 base64 写回沙盒，生成可入库的单品列表。
 * skipIds 里的单品（合并导入时已存在的）不写照片、直接跳过。
 */
export async function materializeBackupItems(
  backup: BackupFile,
  skipIds: Set<string>,
): Promise<WardrobeItem[]> {
  const items: WardrobeItem[] = [];
  for (const backupItem of backup.items) {
    if (skipIds.has(backupItem.id)) continue;
    const { photoBase64, photoExt, ...rest } = backupItem;
    const photoPath = photoBase64
      ? await writePhotoBase64(photoBase64, photoExt ?? 'jpg')
      : undefined;
    items.push({
      ...rest,
      gradient:
        Array.isArray(rest.gradient) && rest.gradient.length === 2
          ? (rest.gradient as [string, string])
          : ['#FBD3DE', '#F2A7BC'],
      seasons: Array.isArray(rest.seasons) ? rest.seasons : [],
      price: typeof rest.price === 'number' ? rest.price : 0,
      tileHeight: typeof rest.tileHeight === 'number' ? rest.tileHeight : 170,
      photoPath,
    });
  }
  return items;
}

/** 覆盖导入前删掉现有全部照片文件 */
export async function deleteAllItemPhotos(items: WardrobeItem[]): Promise<void> {
  for (const item of items) {
    await deletePhotoFile(item.photoPath);
  }
}
