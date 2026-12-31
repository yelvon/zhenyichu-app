/**
 * 本地 SQLite 数据层（expo-sqlite）。
 * 硬约束：全部数据只存用户本机，不联网、不建账号、无统计 SDK。
 *
 * 表：items（单品全部字段）、outfits + outfit_items（穿搭组合）、
 *     wear_log（穿着记录，冷宫清单/穿搭日历/单次成本的地基）、
 *     item_documents（首饰凭证照片，保险箱）、
 *     meta（seeded / demo_cleared 等状态，防演示数据清掉后又种回来）。
 */
import * as SQLite from 'expo-sqlite';

import {
  DEMO_ITEMS,
  DEMO_OUTFITS_SEED,
  type Category,
  type CustomCategory,
  type ItemStatus,
  type Outfit,
  type Season,
  type WardrobeItem,
  type DocumentKind,
  type ItemDocument,
  type WearLogEntry,
} from '../data/demoItems';
import { photoUri } from '../lib/photos';
import { DEMO_IMAGE_BY_ID } from '../demoImages';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('zhenyichu.db');
      await migrate(db);
      await seedIfFirstLaunch(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      subcategory TEXT NOT NULL,
      color_name TEXT NOT NULL,
      gradient_from TEXT NOT NULL,
      gradient_to TEXT NOT NULL,
      price INTEGER NOT NULL DEFAULT 0,
      seasons TEXT NOT NULL,
      status TEXT NOT NULL,
      brand TEXT,
      purchase_date TEXT,
      note TEXT,
      material TEXT,
      storage_box TEXT,
      lent_to TEXT,
      status_since TEXT,
      expected_return TEXT,
      photo_path TEXT,
      tile_height INTEGER NOT NULL DEFAULT 170,
      is_demo INTEGER NOT NULL DEFAULT 0,
      is_incomplete INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outfits (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outfit_items (
      outfit_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (outfit_id, item_id)
    );
    CREATE TABLE IF NOT EXISTS wear_log (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      outfit_id TEXT,
      worn_date TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_wear_log_item_date
      ON wear_log (item_id, worn_date);
    CREATE INDEX IF NOT EXISTS idx_wear_log_date
      ON wear_log (worn_date);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_wear_log_unique
      ON wear_log (item_id, worn_date, IFNULL(outfit_id, ''));
    CREATE TABLE IF NOT EXISTS item_documents (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      photo_path TEXT NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_item_documents_item
      ON item_documents (item_id);
    CREATE TABLE IF NOT EXISTS custom_categories (
      id TEXT PRIMARY KEY,
      parent TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      UNIQUE (parent, name)
    );
  `);
  // 旧版本 items 表没有状态日期两列，逐列补上（新装已在建表语句里）
  const columns = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(items)',
  );
  const columnNames = new Set(columns.map((column) => column.name));
  if (!columnNames.has('status_since')) {
    await db.execAsync('ALTER TABLE items ADD COLUMN status_since TEXT');
  }
  if (!columnNames.has('expected_return')) {
    await db.execAsync('ALTER TABLE items ADD COLUMN expected_return TEXT');
  }
  if (!columnNames.has('is_incomplete')) {
    await db.execAsync(
      'ALTER TABLE items ADD COLUMN is_incomplete INTEGER NOT NULL DEFAULT 0',
    );
  }
  // 旧单品没有状态起始日：用创建时间（本地日期）回填
  await db.execAsync(
    `UPDATE items
        SET status_since = date(created_at / 1000, 'unixepoch', 'localtime')
      WHERE status_since IS NULL`,
  );
}

async function getMeta(db: SQLite.SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM meta WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function getMetaValue(key: string): Promise<string | null> {
  const db = await getDb();
  return getMeta(db, key);
}

export async function setMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

/**
 * 首次启动种入演示数据（14件带图单品+3套穿搭）并打标；
 * 已种过旧版演示且未清除的用户升级为新版演示；已清除的不再种回。
 */
async function seedIfFirstLaunch(db: SQLite.SQLiteDatabase): Promise<void> {
  const seeded = await getMeta(db, 'seeded');
  const demoVersion = await getMeta(db, 'demo_version');
  if (seeded && demoVersion === '2') return;
  const cleared = await getMeta(db, 'demo_cleared');
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    if (seeded && !cleared) {
      const row = await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM items WHERE is_demo = 1',
      );
      if (!row || row.n === 0) {
        await db.runAsync(
          "INSERT INTO meta (key, value) VALUES ('demo_version', '2') ON CONFLICT(key) DO UPDATE SET value = '2'",
        );
        return;
      }
      await db.runAsync(
        'DELETE FROM outfit_items WHERE item_id IN (SELECT id FROM items WHERE is_demo = 1)',
      );
      await db.runAsync(
        'DELETE FROM wear_log WHERE item_id IN (SELECT id FROM items WHERE is_demo = 1)',
      );
      await db.runAsync(
        'DELETE FROM item_documents WHERE item_id IN (SELECT id FROM items WHERE is_demo = 1)',
      );
      await db.runAsync("DELETE FROM outfits WHERE id LIKE 'demo-outfit-%'");
      await db.runAsync('DELETE FROM items WHERE is_demo = 1');
    }
    if (!cleared) {
      for (const [index, item] of DEMO_ITEMS.entries()) {
        await insertItemRow(db, {
          ...item,
          createdAt: now - index * 1000,
          updatedAt: now - index * 1000,
        });
      }
      for (const [index, outfit] of DEMO_OUTFITS_SEED.entries()) {
        const ts = now - index * 1000;
        await db.runAsync(
          'INSERT OR IGNORE INTO outfits (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)',
          [outfit.id, outfit.name, ts, ts],
        );
        for (const [position, itemId] of outfit.itemIds.entries()) {
          await db.runAsync(
            'INSERT OR IGNORE INTO outfit_items (outfit_id, item_id, position) VALUES (?, ?, ?)',
            [outfit.id, itemId, position],
          );
        }
      }
    }
    await db.runAsync(
      "INSERT INTO meta (key, value) VALUES ('seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'",
    );
    await db.runAsync(
      "INSERT INTO meta (key, value) VALUES ('demo_version', '2') ON CONFLICT(key) DO UPDATE SET value = '2'",
    );
  });
}

interface ItemRow {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  color_name: string;
  gradient_from: string;
  gradient_to: string;
  price: number;
  seasons: string;
  status: string;
  brand: string | null;
  purchase_date: string | null;
  note: string | null;
  material: string | null;
  storage_box: string | null;
  lent_to: string | null;
  status_since: string | null;
  expected_return: string | null;
  photo_path: string | null;
  tile_height: number;
  is_demo: number;
  is_incomplete: number;
  created_at: number;
  updated_at: number;
}

function rowToItem(row: ItemRow): WardrobeItem {
  let seasons: Season[] = [];
  try {
    seasons = JSON.parse(row.seasons) as Season[];
  } catch {
    seasons = [];
  }
  return {
    id: row.id,
    name: row.name,
    category: row.category as Category,
    subcategory: row.subcategory,
    colorName: row.color_name,
    gradient: [row.gradient_from, row.gradient_to],
    price: row.price,
    seasons,
    status: row.status as ItemStatus,
    brand: row.brand ?? undefined,
    purchaseDate: row.purchase_date ?? undefined,
    note: row.note ?? undefined,
    material: row.material ?? undefined,
    storageBox: row.storage_box ?? undefined,
    lentTo: row.lent_to ?? undefined,
    statusSince: row.status_since ?? undefined,
    expectedReturn: row.expected_return ?? undefined,
    photoPath: row.photo_path ?? undefined,
    imageUri: row.photo_path ? photoUri(row.photo_path) : row.is_demo === 1 ? DEMO_IMAGE_BY_ID[row.id] : undefined,
    tileHeight: row.tile_height,
    isDemo: row.is_demo === 1,
    incomplete: row.is_incomplete === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function insertItemRow(
  db: SQLite.SQLiteDatabase,
  item: WardrobeItem,
): Promise<void> {
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO items (
      id, name, category, subcategory, color_name, gradient_from, gradient_to,
      price, seasons, status, brand, purchase_date, note, material,
      storage_box, lent_to, status_since, expected_return, photo_path,
      tile_height, is_demo, is_incomplete, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.id,
      item.name,
      item.category,
      item.subcategory,
      item.colorName,
      item.gradient[0],
      item.gradient[1],
      item.price,
      JSON.stringify(item.seasons),
      item.status,
      item.brand ?? null,
      item.purchaseDate ?? null,
      item.note ?? null,
      item.material ?? null,
      item.storageBox ?? null,
      item.lentTo ?? null,
      item.statusSince ?? null,
      item.expectedReturn ?? null,
      item.photoPath ?? null,
      item.tileHeight,
      item.isDemo ? 1 : 0,
      item.incomplete ? 1 : 0,
      item.createdAt ?? now,
      item.updatedAt ?? now,
    ],
  );
}

export async function loadItems(): Promise<WardrobeItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ItemRow>(
    'SELECT * FROM items ORDER BY created_at DESC',
  );
  return rows.map(rowToItem);
}

export async function insertItem(item: WardrobeItem): Promise<void> {
  const db = await getDb();
  await insertItemRow(db, item);
}

export async function updateItemRow(item: WardrobeItem): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE items SET
      name = ?, category = ?, subcategory = ?, color_name = ?,
      gradient_from = ?, gradient_to = ?, price = ?, seasons = ?, status = ?,
      brand = ?, purchase_date = ?, note = ?, material = ?,
      storage_box = ?, lent_to = ?, status_since = ?, expected_return = ?,
      photo_path = ?, tile_height = ?, is_incomplete = ?,
      updated_at = ?
     WHERE id = ?`,
    [
      item.name,
      item.category,
      item.subcategory,
      item.colorName,
      item.gradient[0],
      item.gradient[1],
      item.price,
      JSON.stringify(item.seasons),
      item.status,
      item.brand ?? null,
      item.purchaseDate ?? null,
      item.note ?? null,
      item.material ?? null,
      item.storageBox ?? null,
      item.lentTo ?? null,
      item.statusSince ?? null,
      item.expectedReturn ?? null,
      item.photoPath ?? null,
      item.tileHeight,
      item.incomplete ? 1 : 0,
      Date.now(),
      item.id,
    ],
  );
}

/** 批量更新单品（事务：要么全改，要么全不改） */
export async function updateItemRowsBatch(
  items: WardrobeItem[],
): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      await db.runAsync(
        `UPDATE items SET
          name = ?, category = ?, subcategory = ?, color_name = ?,
          gradient_from = ?, gradient_to = ?, price = ?, seasons = ?, status = ?,
          brand = ?, purchase_date = ?, note = ?, material = ?,
          storage_box = ?, lent_to = ?, status_since = ?, expected_return = ?,
          photo_path = ?, tile_height = ?, is_incomplete = ?, updated_at = ?
         WHERE id = ?`,
        [
          item.name,
          item.category,
          item.subcategory,
          item.colorName,
          item.gradient[0],
          item.gradient[1],
          item.price,
          JSON.stringify(item.seasons),
          item.status,
          item.brand ?? null,
          item.purchaseDate ?? null,
          item.note ?? null,
          item.material ?? null,
          item.storageBox ?? null,
          item.lentTo ?? null,
          item.statusSince ?? null,
          item.expectedReturn ?? null,
          item.photoPath ?? null,
          item.tileHeight,
          item.incomplete ? 1 : 0,
          Date.now(),
          item.id,
        ],
      );
    }
  });
}

export async function deleteItemRow(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM outfit_items WHERE item_id = ?', [id]);
    await db.runAsync('DELETE FROM wear_log WHERE item_id = ?', [id]);
    await db.runAsync('DELETE FROM item_documents WHERE item_id = ?', [id]);
    await db.runAsync('DELETE FROM items WHERE id = ?', [id]);
  });
}

/** 清空演示单品，并记录 demo_cleared，重启不再种回 */
export async function deleteDemoItems(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'DELETE FROM outfit_items WHERE item_id IN (SELECT id FROM items WHERE is_demo = 1)',
    );
    await db.runAsync(
      'DELETE FROM wear_log WHERE item_id IN (SELECT id FROM items WHERE is_demo = 1)',
    );
    await db.runAsync(
      'DELETE FROM item_documents WHERE item_id IN (SELECT id FROM items WHERE is_demo = 1)',
    );
    await db.runAsync("DELETE FROM outfits WHERE id LIKE 'demo-outfit-%'");
    await db.runAsync('DELETE FROM items WHERE is_demo = 1');
    await db.runAsync(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      ['demo_cleared', '1'],
    );
    await db.runAsync(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      ['seeded', '1'],
    );
  });
}

// ---------- 穿着记录 ----------

interface WearLogRow {
  id: string;
  item_id: string;
  outfit_id: string | null;
  worn_date: string;
  created_at: number;
}

function rowToWearLog(row: WearLogRow): WearLogEntry {
  return {
    id: row.id,
    itemId: row.item_id,
    outfitId: row.outfit_id ?? undefined,
    wornDate: row.worn_date,
    createdAt: row.created_at,
  };
}

export async function loadWearLog(): Promise<WearLogEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<WearLogRow>(
    'SELECT * FROM wear_log ORDER BY worn_date DESC, created_at DESC',
  );
  return rows.map(rowToWearLog);
}

/**
 * 写入穿着记录（可多条，如整套 Look）。
 * 同一件+同一天+同一来源重复写会被唯一索引忽略，返回实际新增条数。
 */
export async function insertWearLogEntries(
  entries: WearLogEntry[],
): Promise<number> {
  const db = await getDb();
  let added = 0;
  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      const result = await db.runAsync(
        'INSERT OR IGNORE INTO wear_log (id, item_id, outfit_id, worn_date, created_at) VALUES (?, ?, ?, ?, ?)',
        [
          entry.id,
          entry.itemId,
          entry.outfitId ?? null,
          entry.wornDate,
          entry.createdAt,
        ],
      );
      added += result.changes;
    }
  });
  return added;
}

/** 撤销某件单品某天的穿着记录（含经 Look 带上的那条） */
export async function deleteWearLogForItemDate(
  itemId: string,
  wornDate: string,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'DELETE FROM wear_log WHERE item_id = ? AND worn_date = ?',
    [itemId, wornDate],
  );
}

/** 撤销整套 Look 某天的穿着记录（只删这套带上的，单独记的保留） */
export async function deleteWearLogForOutfitDate(
  outfitId: string,
  wornDate: string,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'DELETE FROM wear_log WHERE outfit_id = ? AND worn_date = ?',
    [outfitId, wornDate],
  );
}

// ---------- 首饰凭证（保险箱） ----------

interface ItemDocumentRow {
  id: string;
  item_id: string;
  kind: string;
  photo_path: string;
  note: string | null;
  created_at: number;
}

function rowToDocument(row: ItemDocumentRow): ItemDocument {
  return {
    id: row.id,
    itemId: row.item_id,
    kind: row.kind as DocumentKind,
    photoPath: row.photo_path,
    imageUri: photoUri(row.photo_path),
    note: row.note ?? undefined,
    createdAt: row.created_at,
  };
}

export async function loadDocuments(): Promise<ItemDocument[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ItemDocumentRow>(
    'SELECT * FROM item_documents ORDER BY created_at DESC',
  );
  return rows.map(rowToDocument);
}

export async function insertDocument(doc: ItemDocument): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO item_documents (id, item_id, kind, photo_path, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [doc.id, doc.itemId, doc.kind, doc.photoPath, doc.note ?? null, doc.createdAt],
  );
}

export async function deleteDocumentRow(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM item_documents WHERE id = ?', [id]);
}

// ---------- 穿搭组合 ----------

export async function loadOutfits(): Promise<Outfit[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    created_at: number;
    updated_at: number;
  }>('SELECT * FROM outfits ORDER BY created_at DESC');
  const outfits: Outfit[] = [];
  for (const row of rows) {
    const links = await db.getAllAsync<{ item_id: string }>(
      'SELECT item_id FROM outfit_items WHERE outfit_id = ? ORDER BY position ASC',
      [row.id],
    );
    outfits.push({
      id: row.id,
      name: row.name,
      itemIds: links.map((l) => l.item_id),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
  return outfits;
}

export async function insertOutfit(outfit: Outfit): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO outfits (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)',
      [outfit.id, outfit.name, outfit.createdAt, outfit.updatedAt],
    );
    for (const [position, itemId] of outfit.itemIds.entries()) {
      await db.runAsync(
        'INSERT OR IGNORE INTO outfit_items (outfit_id, item_id, position) VALUES (?, ?, ?)',
        [outfit.id, itemId, position],
      );
    }
  });
}

export async function deleteOutfitRow(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM outfit_items WHERE outfit_id = ?', [id]);
    // 穿着记录保留（衣服确实穿过），只解除与已删组合的关联
    await db.runAsync(
      'UPDATE wear_log SET outfit_id = NULL WHERE outfit_id = ?',
      [id],
    );
    await db.runAsync('DELETE FROM outfits WHERE id = ?', [id]);
  });
}

// ---------- 自定义分类 ----------

export async function loadCustomCategories(): Promise<CustomCategory[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    parent: string;
    name: string;
    created_at: number;
  }>('SELECT * FROM custom_categories ORDER BY created_at ASC');
  return rows.map((row) => ({
    id: row.id,
    parent: row.parent,
    name: row.name,
    createdAt: row.created_at,
  }));
}

/** 同 parent 下同名已存在时忽略（返回 false），不报错 */
export async function insertCustomCategory(
  entry: CustomCategory,
): Promise<boolean> {
  const db = await getDb();
  const result = await db.runAsync(
    'INSERT OR IGNORE INTO custom_categories (id, parent, name, created_at) VALUES (?, ?, ?, ?)',
    [entry.id, entry.parent, entry.name, entry.createdAt],
  );
  return result.changes > 0;
}

// ---------- 备份导入（覆盖 / 合并） ----------

/**
 * 覆盖恢复：清空现有单品与组合后写入备份内容。
 * 调用方负责先删旧照片文件、把备份照片写回沙盒并填好 photoPath。
 */
export async function replaceAllData(
  items: WardrobeItem[],
  outfits: Outfit[],
  wearLog: WearLogEntry[] = [],
  documents: ItemDocument[] = [],
  customCategories: CustomCategory[] = [],
): Promise<{ addedWearLogs: number; addedDocuments: number }> {
  const db = await getDb();
  let addedWearLogs = 0;
  let addedDocuments = 0;
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM outfit_items');
    await db.runAsync('DELETE FROM outfits');
    await db.runAsync('DELETE FROM wear_log');
    await db.runAsync('DELETE FROM item_documents');
    await db.runAsync('DELETE FROM items');
    await db.runAsync('DELETE FROM custom_categories');
    for (const entry of customCategories) {
      await db.runAsync(
        'INSERT OR IGNORE INTO custom_categories (id, parent, name, created_at) VALUES (?, ?, ?, ?)',
        [entry.id, entry.parent, entry.name, entry.createdAt],
      );
    }
    for (const item of items) await insertItemRow(db, item);
    for (const outfit of outfits) {
      await db.runAsync(
        'INSERT INTO outfits (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)',
        [outfit.id, outfit.name, outfit.createdAt, outfit.updatedAt],
      );
      for (const [position, itemId] of outfit.itemIds.entries()) {
        await db.runAsync(
          'INSERT OR IGNORE INTO outfit_items (outfit_id, item_id, position) VALUES (?, ?, ?)',
          [outfit.id, itemId, position],
        );
      }
    }
    const itemIds = new Set(items.map((item) => item.id));
    for (const entry of wearLog) {
      if (!itemIds.has(entry.itemId)) continue;
      const result = await db.runAsync(
        'INSERT OR IGNORE INTO wear_log (id, item_id, outfit_id, worn_date, created_at) VALUES (?, ?, ?, ?, ?)',
        [
          entry.id,
          entry.itemId,
          entry.outfitId ?? null,
          entry.wornDate,
          entry.createdAt,
        ],
      );
      addedWearLogs += result.changes;
    }
    for (const doc of documents) {
      if (!itemIds.has(doc.itemId)) continue;
      const result = await db.runAsync(
        'INSERT OR IGNORE INTO item_documents (id, item_id, kind, photo_path, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [doc.id, doc.itemId, doc.kind, doc.photoPath, doc.note ?? null, doc.createdAt],
      );
      addedDocuments += result.changes;
    }
    await db.runAsync(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      ['seeded', '1'],
    );
  });
  return { addedWearLogs, addedDocuments };
}

/**
 * 合并导入：id 已存在的单品/组合/穿着记录跳过，只新增没有的。
 * 返回实际新增件数。
 */
export async function mergeData(
  items: WardrobeItem[],
  outfits: Outfit[],
  wearLog: WearLogEntry[] = [],
  documents: ItemDocument[] = [],
  customCategories: CustomCategory[] = [],
): Promise<{
  addedItems: number;
  addedOutfits: number;
  addedWearLogs: number;
  addedDocuments: number;
  skippedDocuments: number;
}> {
  const db = await getDb();
  let addedItems = 0;
  let addedOutfits = 0;
  let addedWearLogs = 0;
  let addedDocuments = 0;
  let skippedDocuments = 0;
  await db.withTransactionAsync(async () => {
    for (const entry of customCategories) {
      await db.runAsync(
        'INSERT OR IGNORE INTO custom_categories (id, parent, name, created_at) VALUES (?, ?, ?, ?)',
        [entry.id, entry.parent, entry.name, entry.createdAt],
      );
    }
    for (const item of items) {
      const existing = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM items WHERE id = ?',
        [item.id],
      );
      if (!existing) {
        await insertItemRow(db, item);
        addedItems += 1;
      }
    }
    for (const outfit of outfits) {
      const existing = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM outfits WHERE id = ?',
        [outfit.id],
      );
      if (!existing) {
        await db.runAsync(
          'INSERT INTO outfits (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)',
          [outfit.id, outfit.name, outfit.createdAt, outfit.updatedAt],
        );
        for (const [position, itemId] of outfit.itemIds.entries()) {
          await db.runAsync(
            'INSERT OR IGNORE INTO outfit_items (outfit_id, item_id, position) VALUES (?, ?, ?)',
            [outfit.id, itemId, position],
          );
        }
        addedOutfits += 1;
      }
    }
    for (const entry of wearLog) {
      const itemExists = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM items WHERE id = ?',
        [entry.itemId],
      );
      if (!itemExists) continue;
      const result = await db.runAsync(
        'INSERT OR IGNORE INTO wear_log (id, item_id, outfit_id, worn_date, created_at) VALUES (?, ?, ?, ?, ?)',
        [
          entry.id,
          entry.itemId,
          entry.outfitId ?? null,
          entry.wornDate,
          entry.createdAt,
        ],
      );
      addedWearLogs += result.changes;
    }
    for (const doc of documents) {
      const itemExists = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM items WHERE id = ?',
        [doc.itemId],
      );
      if (!itemExists) {
        // 挂不到单品上的孤儿凭证跳过并计数，不让整批导入失败
        skippedDocuments += 1;
        continue;
      }
      const result = await db.runAsync(
        'INSERT OR IGNORE INTO item_documents (id, item_id, kind, photo_path, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [doc.id, doc.itemId, doc.kind, doc.photoPath, doc.note ?? null, doc.createdAt],
      );
      if (result.changes > 0) {
        addedDocuments += result.changes;
      } else {
        skippedDocuments += 1;
      }
    }
    await db.runAsync(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      ['seeded', '1'],
    );
  });
  return {
    addedItems,
    addedOutfits,
    addedWearLogs,
    addedDocuments,
    skippedDocuments,
  };
}
