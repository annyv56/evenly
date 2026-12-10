import { describe, expect, it } from 'vitest';
import { checkpointDueAt, dueCheckpoint } from './reminders.js';

const TZ = 'Asia/Kolkata';
const created = new Date('2026-12-01T18:00:00Z'); // 23:30 IST on 1 Dec -> day 0 is 1 Dec IST

describe('checkpointDueAt', () => {
  it('uses the local calendar day and local hour (10:00 IST = 04:30 UTC)', () => {
    expect(checkpointDueAt(created, 3, TZ, 10).toISOString()).toBe('2026-12-04T04:30:00.000Z');
    expect(checkpointDueAt(created, 7, TZ, 10).toISOString()).toBe('2026-12-08T04:30:00.000Z');
  });

  it('day boundary follows IST, not UTC', () => {
    const lateUtc = new Date('2026-12-01T19:00:00Z'); // 00:30 IST on 2 Dec
    expect(checkpointDueAt(lateUtc, 3, TZ, 10).toISOString()).toBe('2026-12-05T04:30:00.000Z');
  });
});

describe('dueCheckpoint', () => {
  const base = { shareCreatedAt: created, notBefore: created, alreadyHandled: new Set<number>(), timeZone: TZ, localHour: 10 };
  const at = (iso: string) => new Date(iso);

  it('nothing before day 3', () => {
    expect(dueCheckpoint({ ...base, now: at('2026-12-04T04:29:00Z') })).toBeNull();
  });

  it('day 3, 5, 7 in sequence', () => {
    expect(dueCheckpoint({ ...base, now: at('2026-12-04T05:00:00Z') })?.day).toBe(3);
    expect(dueCheckpoint({ ...base, now: at('2026-12-06T05:00:00Z'), alreadyHandled: new Set([3]) })?.day).toBe(5);
    expect(dueCheckpoint({ ...base, now: at('2026-12-08T05:00:00Z'), alreadyHandled: new Set([3, 5]) })?.day).toBe(7);
  });

  it('never sends after day 7', () => {
    expect(dueCheckpoint({ ...base, now: at('2026-12-20T05:00:00Z'), alreadyHandled: new Set([3, 5, 7]) })).toBeNull();
  });

  it('does not backfill: if the worker was down, only the latest due checkpoint is sent', () => {
    expect(dueCheckpoint({ ...base, now: at('2026-12-06T05:00:00Z') })?.day).toBe(5);
  });

  it('after a rejected report, resumes only at the next future checkpoint', () => {
    const rejectedAt = at('2026-12-06T06:00:00Z'); // after the day-5 checkpoint
    expect(dueCheckpoint({ ...base, notBefore: rejectedAt, now: at('2026-12-06T07:00:00Z'), alreadyHandled: new Set([3]) })).toBeNull();
    expect(dueCheckpoint({ ...base, notBefore: rejectedAt, now: at('2026-12-08T05:00:00Z'), alreadyHandled: new Set([3]) })?.day).toBe(7);
  });
});
