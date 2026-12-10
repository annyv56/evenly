import { formatINR, type ReminderDay } from '@evenly/core';

/** Gentle, private copy. Never mentions other people's debts or compares anyone. */
export function reminderCopy(day: ReminderDay, x: { title: string; amount: number; creditorName: string }) {
  const amount = formatINR(x.amount);
  const who = x.creditorName.split(' ')[0];
  switch (day) {
    case 3:
      return {
        title: `A gentle reminder about “${x.title}”`,
        message: `Your share of ${amount} to ${who} is still pending. You can review the details and settle whenever you're ready.`,
      };
    case 5:
      return {
        title: `Still pending: “${x.title}”`,
        message: `Your share of ${amount} to ${who} is still pending. You can complete your payment whenever convenient.`,
      };
    case 7:
      return {
        title: `Final reminder: “${x.title}”`,
        message: `This is the final reminder for your share of ${amount} to ${who}. Your balance will stay visible in Evenly until it's settled.`,
      };
  }
}
