import { AppState } from 'react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  CATEGORIES,
  RETURN_STATUSES,
  SUBCATEGORIES,
  type CustomCategory,
  type DocumentKind,
  type ItemDocument,
  type ItemStatus,
  type Outfit,
  type Season,
  type WardrobeItem,
  type WearLogEntry,
} from '../data/demoItems';
import {
  deleteDemoItems as dbDeleteDemoItems,
  deleteDocumentRow,
  deleteItemRow,
  deleteOutfitRow,
  deleteWearLogForItemDate,
  deleteWearLogForOutfitDate,
  insertCustomCategory,
  insertDocument,
  insertItem,
  insertOutfit,
  insertWearLogEntries,
  loadCustomCategories,
  loadDocuments,
  loadItems,
  loadOutfits,
  loadWearLog,
  mergeData,
  replaceAllData,
  updateItemRow,
  updateItemRowsBatch,
  getMetaValue,
  setMeta,
} from '../db/database';
import {
  deleteAllDocumentPhotos,
  deleteAllItemPhotos,
  materializeBackupDocuments,
  materializeBackupItems,
  type BackupFile,
} from '../lib/backup';
import { isValidISODate, todayLocalISO } from '../lib/dates';
import {
  cancelReturnReminder,
  syncReturnReminder,
} from '../lib/notifications';
import { copyPhotoIntoSandbox, deletePhotoFile, photoUri } from '../lib/photos';
import {
  changeVaultPin,
  hasVaultPin,
  resetVaultPin,
  setVaultPin,
  verifyVaultPin,
} from '../lib/vault';
import { isOutfitWornToday } from '../lib/wear';

/**
 * 衣橱状态：SQLite 本地持久化（重启不丢），全部数据只存本机。
 * 照片复制进 App 沙盒，库里只存相对路径。
 * 穿着记录、状态日期、取回提醒都在这里统一收口，页面只管调用。
 */

/** 批量操作可改的字段（换季时一整柜一起动） */
export interface BatchItemPatch {
  status?: ItemStatus;
  seasons?: Season[];
  /** 填箱号即视为换季收纳（状态自动切到换季收纳） */
  storageBox?: string;
}

interface WardrobeContextValue {
  items: WardrobeItem[];
  /** 全部一级类目：内置四类 + 自定义 + 单品里出现过的 */
  categories: string[];
  /** 某一级类目下的二级类目：预设 + 自定义 + 单品里出现过的 */
  subcategoriesOf: (category: string) => string[];
  customCategories: CustomCategory[];
  /** 手动添加一级类目，成功返回类目名，已存在/不合法返回 null */
  addCategory: (name: string) => Promise<string | null>;
  /** 手动添加二级类目，成功返回类目名，已存在/不合法返回 null */
  addSubcategory: (
    category: string,
    name: string,
  ) => Promise<string | null>;
  outfits: Outfit[];
  wearLog: WearLogEntry[];
  documents: ItemDocument[];
  /** 保险箱是否已解锁（离开相关页面/App 切后台自动上锁） */
  vaultUnlocked: boolean;
  vaultHasPin: boolean;
  setupVaultPin: (pin: string) => Promise<void>;
  unlockVault: (pin: string) => Promise<boolean>;
  lockVault: () => void;
  changeVaultPin: (currentPin: string, nextPin: string) => Promise<boolean>;
  resetVaultPin: () => Promise<void>;
  /** 拍照/选图期间暂停切后台上锁 */
  setVaultLockPaused: (paused: boolean) => void;
  addDocument: (
    itemId: string,
    kind: DocumentKind,
    pickedImageUri: string,
    note?: string,
  ) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  loading: boolean;
  /** P0 偏好（meta 本机保存，不进备份） */
  lastEntrySeasons: Season[];
  lastEntryStatus: ItemStatus;
  rememberEntryDefaults: (seasons: Season[], status: ItemStatus) => void;
  demoKeepAsked: boolean;
  markDemoKeepAsked: () => void;
  lastBackupAt: number | null;
  markBackupDone: () => void;
  backupReminderDismissed: boolean;
  dismissBackupReminder: () => void;
  checklistHidden: boolean;
  setChecklistHidden: (hidden: boolean) => void;
  addItem: (item: WardrobeItem, pickedImageUri?: string) => Promise<string>;
  /** 批量快速建档：多张照片一次进衣橱（待完善标记由调用方打好） */
  /** 返回成功/失败件数，单件失败不回滚整批 */
  addItemsBatch: (
    entries: { item: WardrobeItem; pickedImageUri: string }[],
  ) => Promise<{ added: number; failed: number }>;
  /** 复制单品（同款不同色）：返回新单品 id，照片文件复制一份不共用 */
  duplicateItem: (id: string) => Promise<string | null>;
  updateItem: (
    item: WardrobeItem,
    options?: { pickedImageUri?: string; photoRemoved?: boolean },
  ) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  clearDemoItems: () => Promise<void>;
  hasDemoItems: boolean;
  addOutfit: (name: string, itemIds: string[]) => Promise<void>;
  deleteOutfit: (id: string) => Promise<void>;
  /** 「今天穿了」开关：已记录则撤销（含经 Look 带上的那条） */
  toggleWearToday: (itemId: string) => Promise<void>;
  /** 指定日期穿着开关（日历补记/撤销用） */
  toggleWearOnDate: (itemId: string, wornDate: string) => Promise<void>;
  /** 整套 Look「今天穿了」开关：每件各写一条、共用 outfitId */
  toggleOutfitWearToday: (outfit: Outfit) => Promise<void>;
  /** 返回实际更新件数 */
  batchUpdateItems: (ids: string[], patch: BatchItemPatch) => Promise<number>;
  importBackup: (
    backup: BackupFile,
    mode: 'replace' | 'merge',
  ) => Promise<{
    addedItems: number;
    addedOutfits: number;
    addedWearLogs: number;
    addedDocuments: number;
    skippedDocuments: number;
  }>;
}

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

function withDisplayUri(item: WardrobeItem): WardrobeItem {
  return {
    ...item,
    imageUri: item.photoPath ? photoUri(item.photoPath) : undefined,
  };
}

/**
 * 状态相关字段归一化：
 * - 状态变了，statusSince 记今天；没变保留原起始日；
 * - 箱号只在换季收纳时保留，借给谁只在借出时保留，
 *   预计取回日只在送洗中/维修中/借出时保留。
 */
function normalizeStatusFields(
  item: WardrobeItem,
  previous?: WardrobeItem,
): WardrobeItem {
  const statusChanged = previous ? previous.status !== item.status : true;
  return {
    ...item,
    statusSince: statusChanged
      ? todayLocalISO()
      : (item.statusSince ?? previous?.statusSince),
    storageBox: item.status === '换季收纳' ? item.storageBox : undefined,
    lentTo: item.status === '借出' ? item.lentTo : undefined,
    expectedReturn: RETURN_STATUSES.includes(item.status)
      ? item.expectedReturn
      : undefined,
  };
}

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [wearLog, setWearLog] = useState<WearLogEntry[]>([]);
  const [documents, setDocuments] = useState<ItemDocument[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>(
    [],
  );
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [vaultHasPin, setVaultHasPin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lastEntrySeasons, setLastEntrySeasons] = useState<Season[]>([]);
  const [lastEntryStatus, setLastEntryStatus] = useState<ItemStatus>('在家');
  const [demoKeepAsked, setDemoKeepAsked] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const [backupReminderDismissed, setBackupReminderDismissed] = useState(false);
  const [checklistHidden, setChecklistHiddenState] = useState(false);

  const reload = useCallback(async () => {
    const [
      loadedItems,
      loadedOutfits,
      loadedWearLog,
      loadedDocuments,
      loadedCustomCategories,
    ] = await Promise.all([
      loadItems(),
      loadOutfits(),
      loadWearLog(),
      loadDocuments(),
      loadCustomCategories(),
    ]);
    setItems(loadedItems);
    setOutfits(loadedOutfits);
    setWearLog(loadedWearLog);
    setDocuments(loadedDocuments);
    setCustomCategories(loadedCustomCategories);
    setVaultHasPin(await hasVaultPin());
    const [seasonsRaw, statusRaw, keepRaw, backupRaw, dismissRaw, checklistRaw] =
      await Promise.all([
        getMetaValue('p0_last_seasons'),
        getMetaValue('p0_last_status'),
        getMetaValue('p0_demo_keep_asked'),
        getMetaValue('p0_last_backup_at'),
        getMetaValue('p0_backup_reminder_dismissed'),
        getMetaValue('p0_checklist_hidden'),
      ]);
    const validSeasons: Season[] = ['春', '夏', '秋', '冬'];
    setLastEntrySeasons(
      (seasonsRaw ?? '').split(',').filter((v): v is Season =>
        validSeasons.includes(v as Season),
      ),
    );
    const validStatuses: ItemStatus[] = ['在家', '换季收纳', '送洗中', '维修中', '借出'];
    if (statusRaw && validStatuses.includes(statusRaw as ItemStatus)) {
      setLastEntryStatus(statusRaw as ItemStatus);
    }
    setDemoKeepAsked(keepRaw === '1');
    const backupAt = backupRaw ? Number(backupRaw) : NaN;
    setLastBackupAt(Number.isFinite(backupAt) && backupAt > 0 ? backupAt : null);
    setBackupReminderDismissed(dismissRaw === '1');
    setChecklistHiddenState(checklistRaw === '1');
    return loadedItems;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await reload();
        // 启动时补排取回提醒（不请求权限；权限后开的也能补上）
        for (const item of loaded) {
          await syncReturnReminder(item);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const vaultLockPauseCount = useRef(0);
  const setVaultLockPaused = useCallback((paused: boolean) => {
    vaultLockPauseCount.current = Math.max(
      0,
      vaultLockPauseCount.current + (paused ? 1 : -1),
    );
  }, []);

  // App 切到后台就给保险箱上锁（拍照/选图暂停期间除外）
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && vaultLockPauseCount.current === 0) {
        setVaultUnlocked(false);
      }
    });
    return () => subscription.remove();
  }, []);

  const lockVault = useCallback(() => {
    setVaultUnlocked(false);
  }, []);

  const setupVaultPin = useCallback(async (pin: string) => {
    if (await hasVaultPin()) return;
    await setVaultPin(pin);
    setVaultHasPin(true);
    setVaultUnlocked(true);
  }, []);

  const unlockVault = useCallback(async (pin: string) => {
    const ok = await verifyVaultPin(pin);
    if (ok) setVaultUnlocked(true);
    return ok;
  }, []);

  const changeVaultPinAction = useCallback(
    async (currentPin: string, nextPin: string) => {
      return changeVaultPin(currentPin, nextPin);
    },
    [],
  );

  const resetVaultPinAction = useCallback(async () => {
    await resetVaultPin();
    setVaultHasPin(false);
    setVaultUnlocked(false);
  }, []);

  const addDocument = useCallback(
    async (
      itemId: string,
      kind: DocumentKind,
      pickedImageUri: string,
      note?: string,
    ) => {
      const owner = items.find((item) => item.id === itemId);
      if (!owner || owner.category !== '首饰') {
        throw new Error('凭证只能挂在首饰单品下。');
      }
      const photoPath = await copyPhotoIntoSandbox(pickedImageUri);
      const now = Date.now();
      const doc: ItemDocument = {
        id: `doc-${now}-${Math.random().toString(36).slice(2, 8)}`,
        itemId,
        kind,
        photoPath,
        imageUri: photoUri(photoPath),
        note: note?.trim() || undefined,
        createdAt: now,
      };
      try {
        await insertDocument(doc);
      } catch (error) {
        await deletePhotoFile(photoPath);
        throw error;
      }
      setDocuments((prev) => [doc, ...prev]);
    },
    [items],
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      const target = documents.find((doc) => doc.id === id);
      await deleteDocumentRow(id);
      await deletePhotoFile(target?.photoPath);
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    },
    [documents],
  );

  const categories = useMemo<string[]>(() => {
    const names = [...CATEGORIES];
    for (const entry of customCategories) {
      if (!entry.parent && !names.includes(entry.name)) names.push(entry.name);
    }
    for (const item of items) {
      if (!names.includes(item.category)) names.push(item.category);
    }
    return names;
  }, [customCategories, items]);

  const subcategoriesOf = useCallback(
    (category: string): string[] => {
      const names = [...(SUBCATEGORIES[category] ?? [])];
      for (const entry of customCategories) {
        if (entry.parent === category && !names.includes(entry.name)) {
          names.push(entry.name);
        }
      }
      for (const item of items) {
        if (
          item.category === category &&
          item.subcategory &&
          !names.includes(item.subcategory)
        ) {
          names.push(item.subcategory);
        }
      }
      return names;
    },
    [customCategories, items],
  );

  const addCustomCategory = useCallback(
    async (parent: string, rawName: string): Promise<string | null> => {
      const name = rawName.trim();
      if (!name || name.length > 12 || name === '全部') return null;
      const exists = parent
        ? subcategoriesOf(parent).includes(name)
        : categories.includes(name);
      if (exists) return null;
      const entry: CustomCategory = {
        id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        parent,
        name,
        createdAt: Date.now(),
      };
      const inserted = await insertCustomCategory(entry);
      if (!inserted) return null;
      setCustomCategories((prev) => [...prev, entry]);
      return name;
    },
    [categories, subcategoriesOf],
  );

  const addCategory = useCallback(
    (name: string) => addCustomCategory('', name),
    [addCustomCategory],
  );

  const addSubcategory = useCallback(
    (category: string, name: string) => addCustomCategory(category, name),
    [addCustomCategory],
  );

  const rememberEntryDefaults = useCallback((seasons: Season[], status: ItemStatus) => {
    setLastEntrySeasons(seasons);
    setLastEntryStatus(status);
    void setMeta('p0_last_seasons', seasons.join(',')).catch(() => {});
    void setMeta('p0_last_status', status).catch(() => {});
  }, []);
  const markDemoKeepAsked = useCallback(() => {
    setDemoKeepAsked(true);
    void setMeta('p0_demo_keep_asked', '1').catch(() => {});
  }, []);
  const markBackupDone = useCallback(() => {
    const now = Date.now();
    setLastBackupAt(now);
    void setMeta('p0_last_backup_at', String(now)).catch(() => {});
  }, []);
  const dismissBackupReminder = useCallback(() => {
    setBackupReminderDismissed(true);
    void setMeta('p0_backup_reminder_dismissed', '1').catch(() => {});
  }, []);
  const setChecklistHidden = useCallback((hidden: boolean) => {
    setChecklistHiddenState(hidden);
    void setMeta('p0_checklist_hidden', hidden ? '1' : '0').catch(() => {});
  }, []);

  const addItem = useCallback(
    async (item: WardrobeItem, pickedImageUri?: string) => {
      const photoPath = pickedImageUri
        ? await copyPhotoIntoSandbox(pickedImageUri)
        : item.photoPath;
      const now = Date.now();
      const toSave = withDisplayUri(
        normalizeStatusFields({
          ...item,
          photoPath,
          createdAt: item.createdAt ?? now,
          updatedAt: now,
        }),
      );
      await insertItem(toSave);
      setItems((prev) => [toSave, ...prev]);
      // 新单品就填了预计取回日：这时才请求通知权限
      await syncReturnReminder(toSave, {
        requestPermission: Boolean(toSave.expectedReturn),
      });
      return toSave.id;
    },
    [],
  );

  const addItemsBatch = useCallback(
    async (entries: { item: WardrobeItem; pickedImageUri: string }[]) => {
      // 逐件导入：照片复制进 App 沙盒再入库，单件失败不回滚整批，
      // 结果里报成功/失败件数
      const now = Date.now();
      const saved: WardrobeItem[] = [];
      let failed = 0;
      for (const [index, entry] of entries.entries()) {
        let photoPath: string | undefined;
        try {
          photoPath = await copyPhotoIntoSandbox(entry.pickedImageUri);
          const toSave = withDisplayUri(
            normalizeStatusFields({
              ...entry.item,
              photoPath,
              // 保持选图顺序：先选的排前面（列表按创建时间倒序）
              createdAt: now - index,
              updatedAt: now - index,
            }),
          );
          await insertItem(toSave);
          saved.push(toSave);
        } catch {
          failed += 1;
          if (photoPath) {
            await deletePhotoFile(photoPath);
          }
        }
      }
      if (saved.length > 0) {
        setItems((prev) => [...saved, ...prev]);
      }
      return { added: saved.length, failed };
    },
    [],
  );

  const duplicateItem = useCallback(
    async (id: string) => {
      const source = items.find((item) => item.id === id);
      if (!source) return null;
      const now = Date.now();
      const photoPath = source.photoPath
        ? await copyPhotoIntoSandbox(photoUri(source.photoPath))
        : undefined;
      const copy: WardrobeItem = withDisplayUri({
        ...source,
        id: `item-${now}-${Math.random().toString(36).slice(2, 8)}`,
        name: `${source.name}（副本）`,
        photoPath,
        imageUri: undefined,
        // 副本先回到「在家」，箱号/借给谁/预计取回日不沿用；
        // 打待完善标记，提醒改颜色等信息，编辑保存后自动去掉
        status: '在家',
        storageBox: undefined,
        lentTo: undefined,
        expectedReturn: undefined,
        statusSince: todayLocalISO(),
        incomplete: true,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      });
      try {
        await insertItem(copy);
      } catch (error) {
        if (photoPath) {
          await deletePhotoFile(photoPath);
        }
        throw error;
      }
      setItems((prev) => [copy, ...prev]);
      return copy.id;
    },
    [items],
  );

  const updateItem = useCallback(
    async (
      item: WardrobeItem,
      options?: { pickedImageUri?: string; photoRemoved?: boolean },
    ) => {
      const previous = items.find((entry) => entry.id === item.id);
      let photoPath = item.photoPath;
      if (options?.pickedImageUri) {
        const newPath = await copyPhotoIntoSandbox(options.pickedImageUri);
        await deletePhotoFile(item.photoPath);
        photoPath = newPath;
      } else if (options?.photoRemoved) {
        await deletePhotoFile(item.photoPath);
        photoPath = undefined;
      }
      const toSave = withDisplayUri(
        normalizeStatusFields(
          { ...item, photoPath, updatedAt: Date.now() },
          previous,
        ),
      );
      await updateItemRow(toSave);
      setItems((prev) =>
        prev.map((existing) => (existing.id === toSave.id ? toSave : existing)),
      );
      // 预计取回日新填/改了才请求权限；状态改回在家等情况在 sync 里取消旧提醒
      await syncReturnReminder(toSave, {
        requestPermission:
          Boolean(toSave.expectedReturn) &&
          toSave.expectedReturn !== previous?.expectedReturn,
      });
    },
    [items],
  );

  const deleteItem = useCallback(
    async (id: string) => {
      const target = items.find((item) => item.id === id);
      const targetDocs = documents.filter((doc) => doc.itemId === id);
      await deleteItemRow(id);
      await deletePhotoFile(target?.photoPath);
      for (const doc of targetDocs) {
        await deletePhotoFile(doc.photoPath);
      }
      setDocuments((prev) => prev.filter((doc) => doc.itemId !== id));
      await cancelReturnReminder(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setWearLog((prev) => prev.filter((entry) => entry.itemId !== id));
      setOutfits((prev) =>
        prev.map((outfit) => ({
          ...outfit,
          itemIds: outfit.itemIds.filter((itemId) => itemId !== id),
        })),
      );
    },
    [items, documents],
  );

  const clearDemoItems = useCallback(async () => {
    const demoIds = new Set(
      items.filter((item) => item.isDemo).map((item) => item.id),
    );
    const demoDocs = documents.filter((doc) => demoIds.has(doc.itemId));
    await dbDeleteDemoItems();
    for (const doc of demoDocs) {
      await deletePhotoFile(doc.photoPath);
    }
    setDocuments((prev) => prev.filter((doc) => !demoIds.has(doc.itemId)));
    for (const id of demoIds) {
      await cancelReturnReminder(id);
    }
    setItems((prev) => prev.filter((item) => !item.isDemo));
    setWearLog((prev) => prev.filter((entry) => !demoIds.has(entry.itemId)));
    setOutfits((prev) =>
      prev
        .filter((outfit) => !outfit.id.startsWith('demo-outfit-'))
        .map((outfit) => ({
          ...outfit,
          itemIds: outfit.itemIds.filter((itemId) => !demoIds.has(itemId)),
        })),
    );
  }, [items, documents]);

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
    // 穿着记录保留（衣服确实穿过），只解除与已删组合的关联
    setWearLog((prev) =>
      prev.map((entry) =>
        entry.outfitId === id ? { ...entry, outfitId: undefined } : entry,
      ),
    );
  }, []);

  const wearToggleInFlight = useRef<Set<string>>(new Set());

  const toggleWearOnDate = useCallback(
    async (itemId: string, wornDate: string) => {
      // 只许记今天和过去，格式不对或未来日期直接忽略
      if (!isValidISODate(wornDate) || wornDate > todayLocalISO()) return;
      const lockKey = `item:${itemId}:${wornDate}`;
      if (wearToggleInFlight.current.has(lockKey)) return;
      wearToggleInFlight.current.add(lockKey);
      try {
      const today = wornDate;
      const recorded = wearLog.some(
        (entry) => entry.itemId === itemId && entry.wornDate === today,
      );
      if (recorded) {
        await deleteWearLogForItemDate(itemId, today);
        setWearLog((prev) =>
          prev.filter(
            (entry) => !(entry.itemId === itemId && entry.wornDate === today),
          ),
        );
        return;
      }
      const entry: WearLogEntry = {
        id: `wear-${Date.now()}-${itemId}`,
        itemId,
        wornDate: today,
        createdAt: Date.now(),
      };
      await insertWearLogEntries([entry]);
      setWearLog((prev) =>
        prev.some(
          (existing) =>
            existing.itemId === entry.itemId &&
            existing.wornDate === entry.wornDate &&
            !existing.outfitId,
        )
          ? prev
          : [entry, ...prev],
      );
      } finally {
        wearToggleInFlight.current.delete(lockKey);
      }
    },
    [wearLog],
  );

  const toggleWearToday = useCallback(
    async (itemId: string) => {
      await toggleWearOnDate(itemId, todayLocalISO());
    },
    [toggleWearOnDate],
  );

  const toggleOutfitWearToday = useCallback(
    async (outfit: Outfit) => {
      const lockKey = `outfit:${outfit.id}`;
      if (wearToggleInFlight.current.has(lockKey)) return;
      wearToggleInFlight.current.add(lockKey);
      try {
      const today = todayLocalISO();
      if (isOutfitWornToday(wearLog, outfit.id, today)) {
        await deleteWearLogForOutfitDate(outfit.id, today);
        setWearLog((prev) =>
          prev.filter(
            (entry) =>
              !(entry.outfitId === outfit.id && entry.wornDate === today),
          ),
        );
        return;
      }
      const now = Date.now();
      const existingItemIds = new Set(items.map((item) => item.id));
      const entries: WearLogEntry[] = outfit.itemIds
        .filter((itemId) => existingItemIds.has(itemId))
        .map((itemId, index) => ({
          id: `wear-${now}-${index}-${itemId}`,
          itemId,
          outfitId: outfit.id,
          wornDate: today,
          createdAt: now,
        }));
      await insertWearLogEntries(entries);
      setWearLog((prev) => {
        const existingKeys = new Set(
          prev.map(
            (entry) =>
              `${entry.itemId}|${entry.wornDate}|${entry.outfitId ?? ''}`,
          ),
        );
        const fresh = entries.filter(
          (entry) =>
            !existingKeys.has(
              `${entry.itemId}|${entry.wornDate}|${entry.outfitId ?? ''}`,
            ),
        );
        return [...fresh, ...prev];
      });
      } finally {
        wearToggleInFlight.current.delete(lockKey);
      }
    },
    [wearLog, items],
  );

  const batchUpdateItems = useCallback(
    async (ids: string[], patch: BatchItemPatch) => {
      if (ids.length === 0) return 0;
      const idSet = new Set(ids);
      const updated: WardrobeItem[] = [];
      for (const item of items) {
        if (!idSet.has(item.id)) continue;
        const nextStatus: ItemStatus =
          patch.storageBox !== undefined
            ? '换季收纳'
            : (patch.status ?? item.status);
        const next = withDisplayUri(
          normalizeStatusFields(
            {
              ...item,
              status: nextStatus,
              seasons: patch.seasons ?? item.seasons,
              storageBox:
                patch.storageBox !== undefined
                  ? patch.storageBox.trim() || undefined
                  : item.storageBox,
              // 批量改状态不沿用旧的借给谁/预计取回日，避免张冠李戴；
              // 需要填的在单品详情里补
              lentTo: nextStatus === item.status ? item.lentTo : undefined,
              expectedReturn:
                nextStatus === item.status ? item.expectedReturn : undefined,
              updatedAt: Date.now(),
            },
            item,
          ),
        );
        updated.push(next);
      }
      await updateItemRowsBatch(updated);
      const updatedById = new Map(updated.map((item) => [item.id, item]));
      setItems((prev) =>
        prev.map((item) => updatedById.get(item.id) ?? item),
      );
      for (const item of updated) {
        await syncReturnReminder(item);
      }
      return updated.length;
    },
    [items],
  );

  const importBackup = useCallback(
    async (backup: BackupFile, mode: 'replace' | 'merge') => {
      const backupWearLog = backup.wearLog ?? [];
      if (mode === 'replace') {
        for (const item of items) {
          await cancelReturnReminder(item.id);
        }
        // 先把备份照片写好再删旧图，写失败旧数据还在
        const restored = await materializeBackupItems(backup, new Set());
        const restoredDocs = await materializeBackupDocuments(
          backup,
          new Set(),
          new Set(backup.items.map((item) => item.id)),
        );
        await deleteAllItemPhotos(items);
        await deleteAllDocumentPhotos(documents);
        const { addedWearLogs, addedDocuments } = await replaceAllData(
          restored,
          backup.outfits,
          backupWearLog,
          restoredDocs,
          backup.customCategories ?? [],
        );
        const loaded = await reload();
        for (const item of loaded) {
          await syncReturnReminder(item);
        }
        return {
          addedItems: restored.length,
          addedOutfits: backup.outfits.length,
          addedWearLogs,
          addedDocuments,
          skippedDocuments:
            (backup.documents?.length ?? 0) - addedDocuments,
        };
      }
      const existingIds = new Set(items.map((item) => item.id));
      const existingDocIds = new Set(documents.map((doc) => doc.id));
      const restored = await materializeBackupItems(backup, existingIds);
      const restoredDocs = await materializeBackupDocuments(
        backup,
        existingDocIds,
        new Set([
          ...existingIds,
          ...backup.items.map((item) => item.id),
        ]),
      );
      const result = await mergeData(
        restored,
        backup.outfits,
        backupWearLog,
        restoredDocs,
        backup.customCategories ?? [],
      );
      // 已存在/无照片被跳过的凭证也计入跳过数
      result.skippedDocuments +=
        (backup.documents?.length ?? 0) - restoredDocs.length;
      const loaded = await reload();
      for (const item of loaded) {
        await syncReturnReminder(item);
      }
      return result;
    },
    [items, documents, reload],
  );

  const value = useMemo<WardrobeContextValue>(
    () => ({
      items,
      categories,
      subcategoriesOf,
      customCategories,
      addCategory,
      addSubcategory,
      outfits,
      wearLog,
      documents,
      vaultUnlocked,
      vaultHasPin,
      setupVaultPin,
      unlockVault,
      lockVault,
      changeVaultPin: changeVaultPinAction,
      resetVaultPin: resetVaultPinAction,
      addDocument,
      deleteDocument,
      setVaultLockPaused,
      loading,
      lastEntrySeasons,
      lastEntryStatus,
      rememberEntryDefaults,
      demoKeepAsked,
      markDemoKeepAsked,
      lastBackupAt,
      markBackupDone,
      backupReminderDismissed,
      dismissBackupReminder,
      checklistHidden,
      setChecklistHidden,
      addItem,
      addItemsBatch,
      duplicateItem,
      updateItem,
      deleteItem,
      clearDemoItems,
      hasDemoItems: items.some((item) => item.isDemo),
      addOutfit,
      deleteOutfit,
      toggleWearToday,
      toggleWearOnDate,
      toggleOutfitWearToday,
      batchUpdateItems,
      importBackup,
    }),
    [
      items,
      categories,
      subcategoriesOf,
      customCategories,
      addCategory,
      addSubcategory,
      outfits,
      wearLog,
      documents,
      vaultUnlocked,
      vaultHasPin,
      setupVaultPin,
      unlockVault,
      lockVault,
      changeVaultPinAction,
      resetVaultPinAction,
      addDocument,
      deleteDocument,
      setVaultLockPaused,
      loading,
      lastEntrySeasons,
      lastEntryStatus,
      rememberEntryDefaults,
      demoKeepAsked,
      markDemoKeepAsked,
      lastBackupAt,
      markBackupDone,
      backupReminderDismissed,
      dismissBackupReminder,
      checklistHidden,
      setChecklistHidden,
      addItem,
      addItemsBatch,
      duplicateItem,
      updateItem,
      deleteItem,
      clearDemoItems,
      addOutfit,
      deleteOutfit,
      toggleWearToday,
      toggleWearOnDate,
      toggleOutfitWearToday,
      batchUpdateItems,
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
