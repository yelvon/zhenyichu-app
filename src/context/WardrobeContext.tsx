import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { Outfit, WardrobeItem } from '../data/demoItems';
import {
  deleteDemoItems as dbDeleteDemoItems,
  deleteItemRow,
  deleteOutfitRow,
  insertItem,
  insertOutfit,
  loadItems,
  loadOutfits,
  mergeData,
  replaceAllData,
  updateItemRow,
} from '../db/database';
import {
  deleteAllItemPhotos,
  materializeBackupItems,
  type BackupFile,
} from '../lib/backup';
import { copyPhotoIntoSandbox, deletePhotoFile, photoUri } from '../lib/photos';

/**
 * 衣橱状态：SQLite 本地持久化（重启不丢），全部数据只存本机。
 * 照片复制进 App 沙盒，库里只存相对路径。
 */
interface WardrobeContextValue {
  items: WardrobeItem[];
  outfits: Outfit[];
  loading: boolean;
  addItem: (item: WardrobeItem, pickedImageUri?: string) => Promise<void>;
  updateItem: (
    item: WardrobeItem,
    options?: { pickedImageUri?: string; photoRemoved?: boolean },
  ) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  clearDemoItems: () => Promise<void>;
  hasDemoItems: boolean;
  addOutfit: (name: string, itemIds: string[]) => Promise<void>;
  deleteOutfit: (id: string) => Promise<void>;
  importBackup: (
    backup: BackupFile,
    mode: 'replace' | 'merge',
  ) => Promise<{ addedItems: number; addedOutfits: number }>;
}

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

function withDisplayUri(item: WardrobeItem): WardrobeItem {
  return {
    ...item,
    imageUri: item.photoPath ? photoUri(item.photoPath) : undefined,
  };
}

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const [loadedItems, loadedOutfits] = await Promise.all([
      loadItems(),
      loadOutfits(),
    ]);
    setItems(loadedItems);
    setOutfits(loadedOutfits);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await reload();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const addItem = useCallback(
    async (item: WardrobeItem, pickedImageUri?: string) => {
      const photoPath = pickedImageUri
        ? await copyPhotoIntoSandbox(pickedImageUri)
        : item.photoPath;
      const now = Date.now();
      const toSave = withDisplayUri({
        ...item,
        photoPath,
        createdAt: item.createdAt ?? now,
        updatedAt: now,
      });
      await insertItem(toSave);
      setItems((prev) => [toSave, ...prev]);
    },
    [],
  );

  const updateItem = useCallback(
    async (
      item: WardrobeItem,
      options?: { pickedImageUri?: string; photoRemoved?: boolean },
    ) => {
      let photoPath = item.photoPath;
      if (options?.pickedImageUri) {
        const newPath = await copyPhotoIntoSandbox(options.pickedImageUri);
        await deletePhotoFile(item.photoPath);
        photoPath = newPath;
      } else if (options?.photoRemoved) {
        await deletePhotoFile(item.photoPath);
        photoPath = undefined;
      }
      const toSave = withDisplayUri({
        ...item,
        photoPath,
        updatedAt: Date.now(),
      });
      await updateItemRow(toSave);
      setItems((prev) =>
        prev.map((existing) => (existing.id === toSave.id ? toSave : existing)),
      );
    },
    [],
  );

  const deleteItem = useCallback(
    async (id: string) => {
      const target = items.find((item) => item.id === id);
      await deleteItemRow(id);
      await deletePhotoFile(target?.photoPath);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setOutfits((prev) =>
        prev.map((outfit) => ({
          ...outfit,
          itemIds: outfit.itemIds.filter((itemId) => itemId !== id),
        })),
      );
    },
    [items],
  );

  const clearDemoItems = useCallback(async () => {
    const demoIds = new Set(
      items.filter((item) => item.isDemo).map((item) => item.id),
    );
    await dbDeleteDemoItems();
    setItems((prev) => prev.filter((item) => !item.isDemo));
    setOutfits((prev) =>
      prev.map((outfit) => ({
        ...outfit,
        itemIds: outfit.itemIds.filter((itemId) => !demoIds.has(itemId)),
      })),
    );
  }, [items]);

  const addOutfit = useCallback(async (name: string, itemIds: string[]) => {
    const now = Date.now();
    const outfit: Outfit = {
      id: `outfit-${now}`,
      name,
      itemIds,
      createdAt: now,
      updatedAt: now,
    };
    await insertOutfit(outfit);
    setOutfits((prev) => [outfit, ...prev]);
  }, []);

  const deleteOutfit = useCallback(async (id: string) => {
    await deleteOutfitRow(id);
    setOutfits((prev) => prev.filter((outfit) => outfit.id !== id));
  }, []);

  const importBackup = useCallback(
    async (backup: BackupFile, mode: 'replace' | 'merge') => {
      if (mode === 'replace') {
        await deleteAllItemPhotos(items);
        const restored = await materializeBackupItems(backup, new Set());
        await replaceAllData(restored, backup.outfits);
        await reload();
        return {
          addedItems: restored.length,
          addedOutfits: backup.outfits.length,
        };
      }
      const existingIds = new Set(items.map((item) => item.id));
      const restored = await materializeBackupItems(backup, existingIds);
      const result = await mergeData(restored, backup.outfits);
      await reload();
      return result;
    },
    [items, reload],
  );

  const value = useMemo<WardrobeContextValue>(
    () => ({
      items,
      outfits,
      loading,
      addItem,
      updateItem,
      deleteItem,
      clearDemoItems,
      hasDemoItems: items.some((item) => item.isDemo),
      addOutfit,
      deleteOutfit,
      importBackup,
    }),
    [
      items,
      outfits,
      loading,
      addItem,
      updateItem,
      deleteItem,
      clearDemoItems,
      addOutfit,
      deleteOutfit,
      importBackup,
    ],
  );

  return (
    <WardrobeContext.Provider value={value}>{children}</WardrobeContext.Provider>
  );
}

export function useWardrobe(): WardrobeContextValue {
  const ctx = useContext(WardrobeContext);
  if (!ctx) {
    throw new Error('useWardrobe 必须在 WardrobeProvider 内使用');
  }
  return ctx;
}
