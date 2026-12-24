/**
 * 穿着记录的统计口径（冷宫清单、穿搭日历、单次成本都读这里）：
 * - 穿着次数按不同的 worn_date 计数，同一件同一天不管点几次、
 *   是单品页点的还是整套 Look 带上的，都只算 1 次；
 * - 上次穿着取最大的 worn_date。
 */
import type { WearLogEntry } from '../data/demoItems';
import { todayLocalISO } from './dates';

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
