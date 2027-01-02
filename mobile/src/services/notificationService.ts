import notifee, {
  AndroidImportance,
  AuthorizationStatus,
  TriggerType,
  type TimestampTrigger,
} from '@notifee/react-native';
import { addDaysIso } from '../domain/finance';
import type { Bill } from '../types/models';

const CHANNEL_ID = 'bill-due-reminders';

export async function ensureNotificationChannel(): Promise<void> {
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Bill Due Reminders',
    description: 'Local reminders for upcoming unpaid bills',
    importance: AndroidImportance.HIGH,
    vibration: true,
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  const settings = await notifee.requestPermission();
  return (
    settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    settings.authorizationStatus === AuthorizationStatus.PROVISIONAL
  );
}

function buildReminderTimestamp(dueDateIso: string, daysBeforeDue: number): number {
  const targetIso = addDaysIso(dueDateIso, -Math.max(0, daysBeforeDue));
  const [y, m, d] = targetIso.split('-').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1, 9, 0, 0, 0);
  return target.getTime();
}

export async function cancelBillNotification(billId: string): Promise<void> {
  await notifee.cancelNotification(`bill-${billId}`).catch(() => {});
}

export async function cancelAllBillNotifications(): Promise<void> {
  const ids = await notifee.getTriggerNotificationIds();
  for (const id of ids) {
    if (id.startsWith('bill-')) {
      await notifee.cancelTriggerNotification(id).catch(() => {});
    }
  }
}

export async function rescheduleBillNotifications(
  bills: Bill[],
  daysBeforeDue: number,
  enabled: boolean,
): Promise<void> {
  await cancelAllBillNotifications();
  if (!enabled) return;

  await ensureNotificationChannel();
  const granted = await requestNotificationPermission();
  if (!granted) return;

  const now = Date.now();
  const unpaidBills = bills.filter(
    (b) => !b.isDeleted && !b.isPaid && (b.kind ?? 'Bill') === 'Bill',
  );

  for (const bill of unpaidBills) {
    const triggerMs = buildReminderTimestamp(bill.dueDate, daysBeforeDue);
    if (triggerMs <= now) continue;

    const trigger: TimestampTrigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: triggerMs,
      alarmManager: { allowWhileIdle: true },
    };

    const timingLabel =
      daysBeforeDue === 0
        ? 'due today'
        : daysBeforeDue === 1
          ? 'due tomorrow'
          : `due in ${daysBeforeDue} days`;

    await notifee.createTriggerNotification(
      {
        id: `bill-${bill.id}`,
        title: `Bill Reminder: ${bill.name}`,
        body: `${bill.category} bill is ${timingLabel} (${bill.dueDate}).`,
        android: {
          channelId: CHANNEL_ID,
          smallIcon: 'ic_launcher',
          pressAction: { id: 'default' },
        },
      },
      trigger,
    );
  }
}

export async function sendTestLocalNotification(): Promise<{ ok: boolean; message: string }> {
  await ensureNotificationChannel();
  const granted = await requestNotificationPermission();
  if (!granted) {
    return { ok: false, message: 'Notification permission was denied on this device.' };
  }

  await notifee.displayNotification({
    id: `test-${Date.now()}`,
    title: 'AI Finance Planner',
    body: 'Bill due-date reminders are working natively on this device.',
    android: {
      channelId: CHANNEL_ID,
      smallIcon: 'ic_launcher',
      pressAction: { id: 'default' },
    },
  });

  return { ok: true, message: 'Test notification sent!' };
}
