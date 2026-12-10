/**
 * Reminder checkpoint maths. Pure and clock-free: the worker passes `now`.
 * Policy: day 0 = the share's creation date in the delivery timezone; checkpoints on
 * day 3, 5 and 7 at a fixed local hour. Nothing after day 7.
 */
export const REMINDER_DAYS = [3, 5, 7] as const;
export type ReminderDay = (typeof REMINDER_DAYS)[number];

/** Offset (ms) of `timeZone` from UTC at the given instant. */
function tzOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Local calendar date (y, m, d) of an instant in a timezone. */
function localDate(instant: Date, timeZone: string): { y: number; m: number; d: number } {
  const local = new Date(instant.getTime() + tzOffsetMs(instant, timeZone));
  return { y: local.getUTCFullYear(), m: local.getUTCMonth(), d: local.getUTCDate() };
}

/** UTC instant of local wall-clock time y-m-d hh:00 in `timeZone`. */
function zonedToUtc(y: number, m: number, d: number, hour: number, timeZone: string): Date {
  const guess = new Date(Date.UTC(y, m, d, hour));
  const offset = tzOffsetMs(guess, timeZone);
  const result = new Date(guess.getTime() - offset);
  // Re-check once in case the offset changed across the guess (DST zones).
  const offset2 = tzOffsetMs(result, timeZone);
  return offset2 === offset ? result : new Date(guess.getTime() - offset2);
}

export function checkpointDueAt(shareCreatedAt: Date, day: ReminderDay, timeZone: string, localHour: number): Date {
  const { y, m, d } = localDate(shareCreatedAt, timeZone);
  return zonedToUtc(y, m, d + day, localHour, timeZone);
}

/**
 * Which checkpoint (if any) should be sent now.
 * - Only the most recent checkpoint that is already due is considered: missed earlier
 *   checkpoints are never sent retrospectively, and never several at once.
 * - It must be due strictly after `notBefore` (when the member joined, or when a rejected
 *   payment report put the share back to unpaid), so reminders resume at the next
 *   *future* checkpoint only.
 */
export function dueCheckpoint(input: {
  now: Date;
  shareCreatedAt: Date;
  notBefore: Date;
  alreadyHandled: ReadonlySet<number>;
  timeZone: string;
  localHour: number;
}): { day: ReminderDay; dueAt: Date } | null {
  let latest: { day: ReminderDay; dueAt: Date } | null = null;
  for (const day of REMINDER_DAYS) {
    const dueAt = checkpointDueAt(input.shareCreatedAt, day, input.timeZone, input.localHour);
    if (dueAt <= input.now) latest = { day, dueAt };
  }
  if (!latest) return null;
  if (latest.dueAt <= input.notBefore) return null;
  if (input.alreadyHandled.has(latest.day)) return null;
  return latest;
}
