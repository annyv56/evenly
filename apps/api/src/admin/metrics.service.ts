import { Inject, Injectable } from '@nestjs/common';
import { maskMobile } from '@evenly/core';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { Clock } from '../common/clock.ts';
import { money, paise } from '../common/money.ts';
import { PrismaService } from '../prisma/prisma.service.ts';

/**
 * The capstone scoreboard, computed straight from the database.
 *
 * Shared rules (so the numbers can't be inflated):
 * - Groups and accounts the admin marked as own/test/dummy are left out.
 * - Only "shared" expenses count: not cancelled, and at least one person owes someone else.
 * - Days are counted by when an expense was entered (local time zone), not the date someone typed,
 *   so backdating can't create a "second day".
 * - Settled means confirmed by the person who is owed. A payment that was only reported, or an
 *   expense deleted after the first day, never counts as settled.
 */
export const DEFINITIONS = {
  usersOnboarded:
    'Real people (not marked as own/test) who joined a real group in the app and are part of at least one shared expense in it, as a payer or as someone who owes. Each person counts once.',
  repeatGroups: 'Real groups with shared expenses entered on at least 2 different days (counted by the day the expense was entered, India time).',
  settlementRate:
    'Of the money owed on shared expenses at least 7 days old, the share (by value) that the person owed confirmed receiving within 7 days of the expense being entered. Expenses deleted more than a day after entry stay in as unpaid.',
};

const n = (v: unknown) => Number(v ?? 0);
const m = (v: string | null | undefined) => money(paise(v ?? '0'));
const pct = (num: number, den: number) => (den === 0 ? null : Math.round((num / den) * 1000) / 10);

@Injectable()
export class MetricsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** CTEs shared by all queries. `$1` = now, `$2` = time zone. */
  private readonly base = `
    real_groups AS (SELECT * FROM groups WHERE NOT metrics_excluded),
    counted_expenses AS (
      SELECT e.* FROM expenses e JOIN real_groups g ON g.id = e.group_id
      WHERE e.status = 'ACTIVE'
        AND EXISTS (SELECT 1 FROM expense_shares s WHERE s.expense_id = e.id AND s.member_id <> s.creditor_member_id)
    ),
    onboarded AS (
      SELECT gm.group_id, gm.user_id, (gm.user_id <> g.created_by) AS via_invite
      FROM group_members gm
      JOIN users u ON u.id = gm.user_id AND NOT u.metrics_excluded
      JOIN real_groups g ON g.id = gm.group_id
      WHERE gm.joined_at IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM counted_expenses e WHERE e.group_id = gm.group_id AND (
            EXISTS (SELECT 1 FROM expense_shares s WHERE s.expense_id = e.id AND (s.member_id = gm.id OR s.creditor_member_id = gm.id))
            OR EXISTS (SELECT 1 FROM expense_payments p WHERE p.expense_id = e.id AND p.payer_member_id = gm.id)))
    ),
    expense_days AS (
      SELECT group_id, count(DISTINCT (created_at AT TIME ZONE $2)::date)::int AS days, count(*)::int AS expenses,
             min(created_at) AS first_at, max(created_at) AS last_at
      FROM counted_expenses GROUP BY group_id
    ),
    owed_shares AS (
      SELECT s.id, s.share_amount, s.member_id, e.group_id, e.created_at AS started_at,
             (e.created_at <= $1::timestamptz - interval '7 days') AS matured,
             (SELECT coalesce(sum(st.amount), 0) FROM settlements st
               WHERE st.expense_share_id = s.id AND st.confirmed_at <= e.created_at + interval '7 days') AS settled_7d,
             (SELECT coalesce(sum(st.amount), 0) FROM settlements st WHERE st.expense_share_id = s.id) AS settled_all
      FROM expense_shares s
      JOIN expenses e ON e.id = s.expense_id
      JOIN real_groups g ON g.id = e.group_id
      WHERE s.member_id <> s.creditor_member_id
        AND (e.status = 'ACTIVE' OR e.cancelled_at > e.created_at + interval '24 hours')
    )`;

  private q<T>(sql: string) {
    return this.prisma.$queryRawUnsafe<T[]>(`WITH ${this.base} ${sql}`, this.clock.now(), this.config.REMINDER_TIMEZONE);
  }

  async scoreboard() {
    const [[users], [repeat], [settle], [leading], [guard], [excluded]] = await Promise.all([
      this.q<{ total: number; via_invite: number }>(`
        SELECT count(DISTINCT user_id)::int AS total,
               count(DISTINCT user_id) FILTER (WHERE via_invite)::int AS via_invite FROM onboarded`),
      this.q<{ repeat: number; with_expense: number; repeat_multi: number }>(`
        SELECT count(*) FILTER (WHERE days >= 2)::int AS repeat, count(*)::int AS with_expense,
               count(*) FILTER (WHERE days >= 2 AND (SELECT count(*) FROM onboarded o WHERE o.group_id = d.group_id) >= 2)::int AS repeat_multi
        FROM expense_days d`),
      this.q<{ owed: string; settled: string; shares: number; young_owed: string; young_settled: string }>(`
        SELECT coalesce(sum(share_amount) FILTER (WHERE matured), 0)::text AS owed,
               coalesce(sum(settled_7d) FILTER (WHERE matured), 0)::text AS settled,
               count(*) FILTER (WHERE matured)::int AS shares,
               coalesce(sum(share_amount) FILTER (WHERE NOT matured), 0)::text AS young_owed,
               coalesce(sum(settled_all) FILTER (WHERE NOT matured), 0)::text AS young_settled
        FROM owed_shares`),
      this.q<{ invited: number; joined: number; groups: number; second_48h: number; matured: number; reported_3d: number; push_users: number; real_users: number; median_hours: number | null }>(`
        SELECT
          (SELECT count(*) FROM group_members gm JOIN real_groups g ON g.id = gm.group_id
             WHERE gm.user_id IS DISTINCT FROM g.created_by)::int AS invited,
          (SELECT count(*) FROM group_members gm JOIN real_groups g ON g.id = gm.group_id
             WHERE gm.user_id IS DISTINCT FROM g.created_by AND gm.joined_at IS NOT NULL)::int AS joined,
          (SELECT count(*) FROM real_groups)::int AS groups,
          (SELECT count(*) FROM real_groups g WHERE EXISTS (
             SELECT 1 FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id <> g.created_by
               AND gm.joined_at <= g.created_at + interval '48 hours'))::int AS second_48h,
          (SELECT count(*) FROM owed_shares WHERE matured)::int AS matured,
          (SELECT count(*) FROM owed_shares os WHERE os.matured AND EXISTS (
             SELECT 1 FROM payment_reports r WHERE r.expense_share_id = os.id AND r.reported_at <= os.started_at + interval '3 days'))::int AS reported_3d,
          (SELECT count(DISTINCT ps.user_id) FROM push_subscriptions ps JOIN users u ON u.id = ps.user_id AND NOT u.metrics_excluded
             WHERE ps.user_id IN (SELECT user_id FROM onboarded))::int AS push_users,
          (SELECT count(DISTINCT user_id) FROM onboarded)::int AS real_users,
          (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM st.confirmed_at - os.started_at) / 3600)
             FROM settlements st JOIN owed_shares os ON os.id = st.expense_share_id) AS median_hours`),
      this.q<{ confirmed: number; rejected: number; left: number; late_cancelled: number; reminders: number; unsettled_after_all: number }>(`
        SELECT
          (SELECT count(*) FROM payment_reports r JOIN expense_shares s ON s.id = r.expense_share_id JOIN expenses e ON e.id = s.expense_id
             JOIN real_groups g ON g.id = e.group_id WHERE r.status = 'CONFIRMED')::int AS confirmed,
          (SELECT count(*) FROM payment_reports r JOIN expense_shares s ON s.id = r.expense_share_id JOIN expenses e ON e.id = s.expense_id
             JOIN real_groups g ON g.id = e.group_id WHERE r.status = 'REJECTED')::int AS rejected,
          (SELECT count(*) FROM group_members gm JOIN real_groups g ON g.id = gm.group_id WHERE gm.status = 'LEFT')::int AS left,
          (SELECT count(*) FROM expenses e JOIN real_groups g ON g.id = e.group_id
             WHERE e.status = 'CANCELLED' AND e.cancelled_at > e.created_at + interval '24 hours')::int AS late_cancelled,
          (SELECT count(*) FROM reminder_events r JOIN expense_shares s ON s.id = r.expense_share_id JOIN expenses e ON e.id = s.expense_id
             JOIN real_groups g ON g.id = e.group_id WHERE r.status = 'SENT')::int AS reminders,
          (SELECT count(*) FROM owed_shares os WHERE os.settled_all < os.share_amount
             AND (SELECT count(*) FROM reminder_events r WHERE r.expense_share_id = os.id AND r.status = 'SENT') >= 3)::int AS unsettled_after_all`),
      this.prisma.$queryRaw<{ users: number; groups: number }[]>`
        SELECT (SELECT count(*) FROM users WHERE metrics_excluded)::int AS users, (SELECT count(*) FROM groups WHERE metrics_excluded)::int AS groups`,
    ]);

    const owed = paise(settle!.owed);
    const settled = paise(settle!.settled);
    return {
      asOf: this.clock.now().toISOString(),
      timeZone: this.config.REMINDER_TIMEZONE,
      definitions: DEFINITIONS,
      excluded: excluded!,
      scoreboard: {
        usersOnboarded: { value: n(users!.total), joinedThroughInvite: n(users!.via_invite), groupCreators: n(users!.total) - n(users!.via_invite) },
        repeatGroups: { value: n(repeat!.repeat), groupsWithAnExpense: n(repeat!.with_expense), withTwoOrMoreOnboarded: n(repeat!.repeat_multi) },
        settlementRate: {
          percent: pct(settled, owed),
          owed: money(owed),
          settledWithin7Days: money(settled),
          sharesMeasured: n(settle!.shares),
          notYet7DaysOld: { owed: m(settle!.young_owed), settledSoFar: m(settle!.young_settled) },
        },
      },
      leadingIndicators: [
        { key: 'inviteAcceptance', label: 'Invited friends who joined', value: pct(n(leading!.joined), n(leading!.invited)), unit: '%', detail: `${n(leading!.joined)} of ${n(leading!.invited)}` },
        { key: 'secondMember48h', label: 'Groups where a second person joined within 48 hours', value: pct(n(leading!.second_48h), n(leading!.groups)), unit: '%', detail: `${n(leading!.second_48h)} of ${n(leading!.groups)} groups` },
        { key: 'reportedWithin3Days', label: 'Amounts owed where the friend tapped "I have paid" within 3 days', value: pct(n(leading!.reported_3d), n(leading!.matured)), unit: '%', detail: `${n(leading!.reported_3d)} of ${n(leading!.matured)} (expenses 7+ days old)` },
        { key: 'pushOn', label: 'Onboarded people with phone notifications on', value: pct(n(leading!.push_users), n(leading!.real_users)), unit: '%', detail: `${n(leading!.push_users)} of ${n(leading!.real_users)}` },
        { key: 'medianHoursToSettle', label: 'Median time from expense to confirmed payment', value: leading!.median_hours === null ? null : Math.round(n(leading!.median_hours) * 10) / 10, unit: 'hours', detail: 'confirmed payments only' },
      ],
      guardrails: [
        { key: 'rejectedReports', label: '"I have paid" reports the payer marked as not received', value: pct(n(guard!.rejected), n(guard!.rejected) + n(guard!.confirmed)), unit: '%', detail: `${n(guard!.rejected)} of ${n(guard!.rejected) + n(guard!.confirmed)} reviewed` },
        { key: 'membersLeft', label: 'People who left a group', value: n(guard!.left), unit: 'people', detail: 'rising numbers can mean the app is causing friction' },
        { key: 'lateCancelled', label: 'Expenses deleted more than a day after entry', value: n(guard!.late_cancelled), unit: 'expenses', detail: 'can signal disputes; counted as unpaid in the settlement rate' },
        { key: 'remindersSent', label: 'Private reminders sent', value: n(guard!.reminders), unit: 'reminders', detail: 'at most 3 per amount owed (days 3, 5, 7)' },
        { key: 'unpaidAfterAllReminders', label: 'Amounts still unpaid after all 3 reminders', value: n(guard!.unsettled_after_all), unit: 'amounts', detail: 'reminders are not working for these; never escalate further' },
      ],
    };
  }

  /** Acquisition log: one row per group (including excluded ones, marked), for the Google Sheet. */
  async groups() {
    const rows = await this.prisma.$queryRawUnsafe<
      {
        id: string; name: string; created_at: Date; excluded: boolean; creator: string | null; members: number; invited: number; joined: number;
        onboarded: number; active: number; days: number | null; expenses: number | null; first_at: Date | null; last_at: Date | null;
        owed: string; settled: string; outstanding: string;
      }[]
    >(`
      WITH ${this.base.replace('real_groups AS (SELECT * FROM groups WHERE NOT metrics_excluded)', 'real_groups AS (SELECT * FROM groups)')}
      SELECT g.id, g.name, g.created_at, g.metrics_excluded AS excluded, cu.name AS creator,
        (SELECT count(*) FROM group_members gm WHERE gm.group_id = g.id)::int AS members,
        (SELECT count(*) FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id IS DISTINCT FROM g.created_by)::int AS invited,
        (SELECT count(*) FROM group_members gm WHERE gm.group_id = g.id AND gm.joined_at IS NOT NULL)::int AS joined,
        (SELECT count(*) FROM onboarded o JOIN users u ON u.id = o.user_id WHERE o.group_id = g.id)::int AS onboarded,
        (SELECT count(DISTINCT a.actor_user_id) FROM audit_logs a JOIN users u ON u.id = a.actor_user_id AND NOT u.metrics_excluded
           WHERE a.group_id = g.id AND a.action IN ('EXPENSE_CREATED', 'EXPENSE_EDITED', 'PAYMENT_REPORTED', 'PAYMENT_CONFIRMED', 'PAYMENT_REJECTED'))::int AS active,
        d.days, d.expenses, d.first_at, d.last_at,
        (SELECT coalesce(sum(share_amount), 0) FROM owed_shares os WHERE os.group_id = g.id AND os.matured)::text AS owed,
        (SELECT coalesce(sum(settled_7d), 0) FROM owed_shares os WHERE os.group_id = g.id AND os.matured)::text AS settled,
        (SELECT coalesce(sum(s.outstanding_amount), 0) FROM expense_shares s JOIN expenses e ON e.id = s.expense_id
           WHERE e.group_id = g.id AND e.status = 'ACTIVE')::text AS outstanding
      FROM groups g
      JOIN users cu ON cu.id = g.created_by
      LEFT JOIN expense_days d ON d.group_id = g.id
      ORDER BY g.created_at DESC`, this.clock.now(), this.config.REMINDER_TIMEZONE);

    return {
      asOf: this.clock.now().toISOString(),
      items: rows.map((r) => {
        const owed = paise(r.owed);
        const settled = paise(r.settled);
        return {
          id: r.id,
          name: r.name,
          createdAt: r.created_at.toISOString(),
          excluded: r.excluded,
          creator: r.creator,
          members: n(r.members),
          invited: n(r.invited),
          joined: n(r.joined),
          onboarded: n(r.onboarded),
          activeMembers: n(r.active),
          moreThanOneActive: n(r.active) >= 2,
          expenses: n(r.expenses),
          expenseDays: n(r.days),
          repeat: n(r.days) >= 2,
          firstExpenseAt: r.first_at?.toISOString() ?? null,
          lastExpenseAt: r.last_at?.toISOString() ?? null,
          owedOver7Days: money(owed),
          settledWithin7Days: money(settled),
          settlementRate: pct(settled, owed),
          settledWithin7DaysAny: settled > 0,
          stillOutstanding: m(r.outstanding),
        };
      }),
    };
  }

  /** Accounts, for marking own/test ones. Numbers are masked; no balances are shown. */
  async users(search?: string) {
    const term = search?.trim().slice(0, 40) ?? '';
    const rows = await this.prisma.user.findMany({
      where: term
        ? {
            OR: [
              { name: { contains: term, mode: 'insensitive' } },
              // People who joined from an invite may only have the name the group creator gave them.
              { memberships: { some: { displayName: { contains: term, mode: 'insensitive' } } } },
              { mobileNumber: { endsWith: term.replace(/\D/g, '') || '§' } },
            ],
          }
        : {},
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, name: true, mobileNumber: true, createdAt: true, metricsExcluded: true, memberships: { select: { displayName: true }, take: 1, orderBy: { createdAt: 'asc' } }, _count: { select: { memberships: true, groupsCreated: true } } },
    });
    return {
      items: rows.map((u) => ({
        id: u.id,
        name: u.name ?? u.memberships[0]?.displayName ?? null,
        mobile: maskMobile(u.mobileNumber),
        createdAt: u.createdAt.toISOString(),
        excluded: u.metricsExcluded,
        groups: u._count.memberships,
        groupsCreated: u._count.groupsCreated,
      })),
    };
  }
}
