/**
 * 本地日期工具：统一用 YYYY-MM-DD（本地时区）表示「哪一天」。
 * 穿着记录、状态起始日、预计取回日都用这个格式，避免时区换算把日期挪一天。
 */

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** 今天的本地日期，YYYY-MM-DD */
export function todayLocalISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 校验 YYYY-MM-DD 且是真实存在的日期 */
export function isValidISODate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/** 在 YYYY-MM-DD 上加减天数，返回 YYYY-MM-DD；输入无效时原样返回 */
export function addDaysISO(iso: string, days: number): string {
  if (!isValidISODate(iso)) return iso;
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  return todayLocalISO(date);
}

/**
 * 目标日期距今天还有几天：0 = 今天，负数 = 已逾期，null = 日期无效。
 */
export function daysUntilISO(iso: string | undefined): number | null {
  if (!iso || !isValidISODate(iso)) return null;
  const [year, month, day] = iso.split('-').map(Number);
  const target = new Date(year, month - 1, day);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - startOfToday.getTime()) / 86_400_000);
}

/** 把 YYYY-MM-DD 转成本地时间当天上午 9 点（取回提醒的触发时刻） */
export function isoDateAtNine(iso: string): Date | null {
  if (!isValidISODate(iso)) return null;
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day, 9, 0, 0, 0);
}
