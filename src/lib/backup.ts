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
 *   wearLog?: [{ id, itemId, outfitId?, wornDate, createdAt }],
 *   documents?: [{ id, itemId, kind, note?, createdAt, photoBase64, photoExt }]
 * }
 * wearLog/documents 为后加的可选字段：旧备份没有也能导入，版本号仍为 1。
 * 保险箱 PIN 的哈希和盐不进备份，恢复后重新设置。
 * 照片以 base64 内嵌在 JSON 里，导入时写回 App 沙盒 photos/ 并生成新相对路径。
 */
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import {
  DOCUMENT_KINDS,
  type CustomCategory,
  type ItemDocument,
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

export interface BackupDocument
  extends Omit<ItemDocument, 'imageUri' | 'photoPath'> {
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
  /** 首饰凭证（旧备份可能没有；合并导入按 id 去重，孤儿跳过计数） */
  documents?: BackupDocument[];
  /** 用户手动添加的分类（旧备份可能没有，导入时按空处理） */
  customCategories?: CustomCategory[];
}

/** 组装备份内容（照片读为 base64 内嵌） */
export async function buildBackup(
  items: WardrobeItem[],
  outfits: Outfit[],
  wearLog: WearLogEntry[] = [],
  documents: ItemDocument[] = [],
  customCategories: CustomCategory[] = [],
): Promise<BackupFile> {
  const demoIds = new Set(items.filter((i) => i.isDemo).map((i) => i.id));
  const backupItems: BackupItem[] = [];
  for (const item of items.filter((i) => !i.isDemo)) {
    const { imageUri: _imageUri, photoPath, ...rest } = item;
    const photoBase64 = await readPhotoBase64(photoPath);
    backupItems.push({
      ...rest,
      photoBase64,
      photoExt: photoPath ? photoExtension(photoPath) : undefined,
    });
  }
  const backupDocuments: BackupDocument[] = [];
  for (const doc of documents.filter((d) => !demoIds.has(d.itemId))) {
    const { imageUri: _imageUri, photoPath, ...rest } = doc;
    backupDocuments.push({
      ...rest,
      photoBase64: await readPhotoBase64(photoPath),
      photoExt: photoExtension(photoPath),
    });
  }
  return {
    app: 'zhenyichu',
    version: 1,
    exportedAt: new Date().toISOString(),
    items: backupItems,
    outfits: outfits.filter((o) => !o.id.startsWith('demo-outfit-')).map((o) => ({ ...o, itemIds: o.itemIds.filter((id) => !demoIds.has(id)) })),
    wearLog: wearLog.filter((e) => !demoIds.has(e.itemId)),
    documents: backupDocuments,
    customCategories,
  };
}

/** 导出：写 JSON 到本机缓存目录，再打开系统分享面板交给用户处置 */
export async function exportBackup(
  items: WardrobeItem[],
  outfits: Outfit[],
  wearLog: WearLogEntry[] = [],
  documents: ItemDocument[] = [],
  customCategories: CustomCategory[] = [],
): Promise<void> {
  const backup = await buildBackup(
    items,
    outfits,
    wearLog,
    documents,
    customCategories,
  );
  const stamp = backup.exportedAt.slice(0, 10).replace(/-/g, '');
  const uri = `${FileSystem.cacheDirectory}qianyijian-backup-${stamp}.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(backup), {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('这台设备暂时不能打开分享面板，备份文件已生成在本机缓存里。');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/json',
    dialogTitle: '保存倩衣间备份',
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
    throw new Error('这个文件不是倩衣间的备份文件。');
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
      !item.category.trim() ||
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
  if (raw.documents !== undefined) {
    if (!Array.isArray(raw.documents)) {
      throw new Error('备份里有首饰凭证数据不完整，已停止导入。');
    }
    for (const doc of raw.documents as unknown[]) {
      if (
        !isRecord(doc) ||
        typeof doc.id !== 'string' ||
        typeof doc.itemId !== 'string' ||
        typeof doc.kind !== 'string' ||
        !(DOCUMENT_KINDS as string[]).includes(doc.kind) ||
        typeof doc.createdAt !== 'number' ||
        !Number.isFinite(doc.createdAt) ||
        (doc.note !== undefined && typeof doc.note !== 'string') ||
        (doc.photoBase64 !== undefined &&
          typeof doc.photoBase64 !== 'string') ||
        (doc.photoExt !== undefined && typeof doc.photoExt !== 'string')
      ) {
        throw new Error('备份里有首饰凭证数据不完整，已停止导入。');
      }
    }
  }
  if (raw.customCategories !== undefined) {
    if (!Array.isArray(raw.customCategories)) {
      throw new Error('备份里有自定义分类数据不完整，已停止导入。');
    }
    for (const entry of raw.customCategories as unknown[]) {
      if (
        !isRecord(entry) ||
        typeof entry.id !== 'string' ||
        typeof entry.parent !== 'string' ||
        typeof entry.name !== 'string' ||
        !entry.name.trim() ||
        typeof entry.createdAt !== 'number' ||
        !Number.isFinite(entry.createdAt)
      ) {
        throw new Error('备份里有自定义分类数据不完整，已停止导入。');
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
    if (backupItem.isDemo || skipIds.has(backupItem.id)) continue;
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

/**
 * 把备份里的凭证照片写回沙盒，生成可入库的凭证列表。
 * skipIds 里的凭证（合并导入时已存在的）不写照片、直接跳过；
 * 没有照片数据的凭证跳过（凭证必须有图）。
 */
export async function materializeBackupDocuments(
  backup: BackupFile,
  skipIds: Set<string>,
  validItemIds?: Set<string>,
): Promise<ItemDocument[]> {
  const documents: ItemDocument[] = [];
  const seenIds = new Set<string>();
  for (const backupDoc of backup.documents ?? []) {
    // 已存在、备份内重复、挂不上单品的凭证不写照片，避免文件泄漏
    if (skipIds.has(backupDoc.id) || seenIds.has(backupDoc.id)) continue;
    seenIds.add(backupDoc.id);
    if (validItemIds && !validItemIds.has(backupDoc.itemId)) continue;
    const { photoBase64, photoExt, ...rest } = backupDoc;
    if (!photoBase64) continue;
    const photoPath = await writePhotoBase64(photoBase64, photoExt ?? 'jpg');
    documents.push({ ...rest, photoPath });
  }
  return documents;
}

/** 覆盖导入前删掉现有全部凭证照片文件 */
export async function deleteAllDocumentPhotos(
  documents: ItemDocument[],
): Promise<void> {
  for (const doc of documents) {
    await deletePhotoFile(doc.photoPath);
  }
}
