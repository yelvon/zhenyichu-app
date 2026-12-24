/**
 * 穿着记录的统计口径（冷宫清单、穿搭日历、单次成本都读这里）：
 * - 穿着次数按不同的 worn_date 计数，同一件同一天不管点几次、
 *   是单品页点的还是整套 Look 带上的，都只算 1 次；
 * - 上次穿着取最大的 worn_date。
 */
import type { WardrobeItem, WearLogEntry } from '../data/demoItems';
import { isValidISODate, todayLocalISO } from './dates';

export interface WearStats {
  /** 穿过的天数（按不同日期计数） */
  wearDays: number;
  /** 上次穿着日期 YYYY-MM-DD，没穿过为 undefined */
  lastWornDate?: string;
  /** 今天是否已记录 */
  wornToday: boolean;
}

export function getWearStats(
  wearLog: WearLogEntry[],
  itemId: string,
  today: string = todayLocalISO(),
): WearStats {
  const dates = new Set<string>();
  let lastWornDate: string | undefined;
  for (const entry of wearLog) {
    if (entry.itemId !== itemId) continue;
    dates.add(entry.wornDate);
    if (!lastWornDate || entry.wornDate > lastWornDate) {
      lastWornDate = entry.wornDate;
    }
  }
  return {
    wearDays: dates.size,
    lastWornDate,
    wornToday: dates.has(today),
  };
}

/** 整套 Look 今天是否已记录（有 outfit_id 指向它的今天记录） */
export function isOutfitWornToday(
  wearLog: WearLogEntry[],
  outfitId: string,
  today: string = todayLocalISO(),
): boolean {
  return wearLog.some(
    (entry) => entry.outfitId === outfitId && entry.wornDate === today,
  );
}

export interface IdleInfo {
  /** 闲置天数：上次穿着距今；从未穿过按入库距今 */
  idleDays: number;
  wearDays: number;
  lastWornDate?: string;
  neverWorn: boolean;
}

/** 冷宫口径：闲置天数（从未穿过按入库天数） */
export function getIdleInfo(
  wearLog: WearLogEntry[],
  item: WardrobeItem,
  today: string = todayLocalISO(),
): IdleInfo {
  const stats = getWearStats(wearLog, item.id, today);
  // 统一按本地日历日期差算，不按满 24 小时，避免晚一天进冷宫
  const dayDiff = (fromISO: string): number => {
    if (!isValidISODate(fromISO) || !isValidISODate(today)) return 0;
    const [fy, fm, fd] = fromISO.split('-').map(Number);
    const [ty, tm, td] = today.split('-').map(Number);
    const diff = Math.round(
      (new Date(ty, tm - 1, td).getTime() -
        new Date(fy, fm - 1, fd).getTime()) /
        86_400_000,
    );
    return Math.max(0, diff);
  };
  if (stats.lastWornDate) {
    return {
      idleDays: dayDiff(stats.lastWornDate),
      wearDays: stats.wearDays,
      lastWornDate: stats.lastWornDate,
      neverWorn: false,
    };
  }
  const createdISO = todayLocalISO(
    item.createdAt ? new Date(item.createdAt) : new Date(),
  );
  return { idleDays: dayDiff(createdISO), wearDays: 0, neverWorn: true };
}

/** 按日期分组穿着记录：YYYY-MM-DD -> 当天记录（日历用） */
export function groupWearLogByDate(
  wearLog: WearLogEntry[],
): Map<string, WearLogEntry[]> {
  const map = new Map<string, WearLogEntry[]>();
  // 按记录时间升序（id 兜底），保证「当天第一条」顺序固定，
  // 日历缩略图不会每次刷新换一张
  const sorted = [...wearLog].sort(
    (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  );
  for (const entry of sorted) {
    const list = map.get(entry.wornDate) ?? [];
    list.push(entry);
    map.set(entry.wornDate, list);
  }
  return map;
}
