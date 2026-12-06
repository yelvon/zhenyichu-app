/**
 * 本地 SQLite 数据层（expo-sqlite）。
 * 硬约束：全部数据只存用户本机，不联网、不建账号、无统计 SDK。
 *
 * 表：items（单品全部字段）、outfits + outfit_items（穿搭组合）、
 *     meta（seeded / demo_cleared 等状态，防演示数据清掉后又种回来）。
 */
import * as SQLite from 'expo-sqlite';

import {
  DEMO_ITEMS,
  type Category,
  type ItemStatus,
  type Outfit,
  type Season,
  type WardrobeItem,
} from '../data/demoItems';
import { photoUri } from '../lib/photos';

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
      photo_path TEXT,
      tile_height INTEGER NOT NULL DEFAULT 170,
      is_demo INTEGER NOT NULL DEFAULT 0,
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
  `);
}

async function getMeta(db: SQLite.SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM meta WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

/**
 * 首次启动种入 14 件演示数据并打标。
 * meta.seeded 一旦写入就永不再种——用户清空演示后重启不会回来。
 */
async function seedIfFirstLaunch(db: SQLite.SQLiteDatabase): Promise<void> {
  const seeded = await getMeta(db, 'seeded');
  if (seeded) return;
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const [index, item] of DEMO_ITEMS.entries()) {
      await insertItemRow(db, {
        ...item,
        createdAt: now - index * 1000,
        updatedAt: now - index * 1000,
      });
    }
    await db.runAsync('INSERT INTO meta (key, value) VALUES (?, ?)', [
      'seeded',
      '1',
    ]);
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
  photo_path: string | null;
  tile_height: number;
  is_demo: number;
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
    photoPath: row.photo_path ?? undefined,
    imageUri: row.photo_path ? photoUri(row.photo_path) : undefined,
    tileHeight: row.tile_height,
    isDemo: row.is_demo === 1,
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
      storage_box, lent_to, photo_path, tile_height, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      item.photoPath ?? null,
      item.tileHeight,
      item.isDemo ? 1 : 0,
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
      storage_box = ?, lent_to = ?, photo_path = ?, tile_height = ?,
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
      item.photoPath ?? null,
      item.tileHeight,
      Date.now(),
      item.id,
    ],
  );
}

export async function deleteItemRow(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM outfit_items WHERE item_id = ?', [id]);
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
    await db.runAsync('DELETE FROM outfits WHERE id = ?', [id]);
  });
}

// ---------- 备份导入（覆盖 / 合并） ----------

/**
 * 覆盖恢复：清空现有单品与组合后写入备份内容。
 * 调用方负责先删旧照片文件、把备份照片写回沙盒并填好 photoPath。
 */
export async function replaceAllData(
  items: WardrobeItem[],
  outfits: Outfit[],
): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM outfit_items');
    await db.runAsync('DELETE FROM outfits');
    await db.runAsync('DELETE FROM items');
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
    await db.runAsync(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      ['seeded', '1'],
    );
  });
}

/**
 * 合并导入：id 已存在的单品/组合跳过，只新增没有的。
 * 返回实际新增件数。
 */
export async function mergeData(
  items: WardrobeItem[],
  outfits: Outfit[],
): Promise<{ addedItems: number; addedOutfits: number }> {
  const db = await getDb();
  let addedItems = 0;
  let addedOutfits = 0;
  await db.withTransactionAsync(async () => {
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
    await db.runAsync(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      ['seeded', '1'],
    );
  });
  return { addedItems, addedOutfits };
}
