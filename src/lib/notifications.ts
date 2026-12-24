/**
 * 取回提醒：只用 expo-notifications 的本地定时通知。
 * 硬约束：绝不取 Expo Push Token、不注册远程推送、不联网；
 * 通知由手机系统在本机到时弹出。
 *
 * - 每件单品一个固定 identifier：return-<单品id>，方便取消/重排；
 * - 权限只在用户第一次填预计取回日时请求（见 syncReturnReminder 的
 *   requestPermission 参数），打开 App 不弹；
 * - 状态改回在家、改预计取回日、删单品时由调用方同步取消或重排。
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { RETURN_STATUSES, type WardrobeItem } from '../data/demoItems';
import { isoDateAtNine } from './dates';

const CHANNEL_ID = 'return-reminders';

function reminderIdentifier(itemId: string): string {
  return `return-${itemId}`;
}

/** App 启动时配置前台展示方式；不请求权限、不联网 */
export function configureNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: '取回提醒',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/**
 * 确认通知权限：已授权直接返回 true；未决定过才弹系统请求。
 * 只应在用户填了预计取回日、明确需要提醒时调用。
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    await ensureAndroidChannel();
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

/** 取消某件单品的取回提醒（没有也不报错） */
export async function cancelReturnReminder(itemId: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(
      reminderIdentifier(itemId),
    );
  } catch {
    // 本地通知取消失败不影响数据本身，静默即可
  }
}

/**
 * 按单品当前状态同步取回提醒：
 * - 送洗中/维修中/借出且填了预计取回日 → 在取回日上午 9 点提醒
 *   （今天已过 9 点则 1 分钟后提醒一次；已逾期的不排，靠 App 内列表）；
 * - 其他情况 → 取消旧提醒。
 * requestPermission=true 时（用户刚填预计取回日）才请求权限；
 * 导入备份等批量同步传 false，只在已有权限时排期。
 */
export async function syncReturnReminder(
  item: WardrobeItem,
  options?: { requestPermission?: boolean },
): Promise<void> {
  const needsReminder =
    RETURN_STATUSES.includes(item.status) && Boolean(item.expectedReturn);
  if (!needsReminder || !item.expectedReturn) {
    await cancelReturnReminder(item.id);
    return;
  }

  const fireAt = isoDateAtNine(item.expectedReturn);
  if (!fireAt) {
    await cancelReturnReminder(item.id);
    return;
  }
  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  if (fireAt.getTime() < startOfToday.getTime()) {
    // 已逾期：不再排系统通知，App 内到期列表会一直显示
    await cancelReturnReminder(item.id);
    return;
  }
  // 今天已过 9 点：只有用户刚填/刚改预计取回日时才补发一次（1 分钟后）；
  // 普通同步（编辑其他字段、启动补排等）不再重复弹，靠 App 内列表提醒
  if (fireAt.getTime() <= now && !options?.requestPermission) {
    await cancelReturnReminder(item.id);
    return;
  }
  const triggerDate =
    fireAt.getTime() > now ? fireAt : new Date(now + 60_000);

  try {
    const granted = options?.requestPermission
      ? await ensureNotificationPermission()
      : (await Notifications.getPermissionsAsync()).granted;
    // 先取消旧提醒再排新的：权限未授予时也不能留着旧日期的通知
    await cancelReturnReminder(item.id);
    if (!granted) return;
    await ensureAndroidChannel();
    const statusText =
      item.status === '借出'
        ? item.lentTo
          ? `借给${item.lentTo}的`
          : '借出的'
        : item.status === '送洗中'
          ? '送洗的'
          : '维修的';
    await Notifications.scheduleNotificationAsync({
      identifier: reminderIdentifier(item.id),
      content: {
        title: '该取回啦',
        body: `${statusText}「${item.name}」预计今天取回，别忘了哦。`,
        data: { itemId: item.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    // 排期失败（权限、系统限制等）不影响保存，App 内列表仍会提醒
  }
}
