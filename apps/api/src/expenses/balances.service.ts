import { Injectable } from '@nestjs/common';
import { buildUpiLink, fromDecimal, isValidVpa, sum } from '@evenly/core';
import { money, paise } from '../common/money.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { shareStatus } from './share-status.ts';

/**
 * Balances are derived server-side from the expense_shares ledger:
 * outstanding_amount only ever drops when a creditor confirms a payment (a settlement row).
 * Every figure here is scoped to the caller's own relationships, never anyone else's.
 */
@Injectable()
export class BalancesService {
  constructor(private readonly prisma: PrismaService) {}

  private async openShares(groupId: string, memberId: string) {
    return this.prisma.expenseShare.findMany({
      where: {
        OR: [{ memberId }, { creditorMemberId: memberId }],
        outstandingAmount: { gt: 0 },
        expense: { groupId, status: 'ACTIVE' },
      },
      include: {
        expense: { select: { id: true, title: true, expenseDate: true } },
        member: { select: { id: true, displayName: true, status: true } },
        creditor: { select: { id: true, displayName: true, status: true, user: { select: { upiId: true } } } },
        paymentReports: { where: { status: 'REPORTED' }, select: { id: true, reportedAt: true } },
      },
      orderBy: [{ expense: { expenseDate: 'asc' } }, { id: 'asc' }],
    });
  }

  async myGroupTotals(groupId: string, memberId: string) {
    const shares = await this.openShares(groupId, memberId);
    const youOwe = sum(shares.filter((s) => s.memberId === memberId).map((s) => paise(s.outstandingAmount)));
    const owedToYou = sum(shares.filter((s) => s.creditorMemberId === memberId).map((s) => paise(s.outstandingAmount)));
    return { youOwe: money(youOwe), owedToYou: money(owedToYou), net: money(owedToYou - youOwe) };
  }

  /** Personal balance screen: who I owe and who owes me, per person, with the underlying expense shares. */
  async myGroupBalance(groupId: string, memberId: string, groupName: string) {
    const shares = await this.openShares(groupId, memberId);
    type Item = { shareId: string; expenseId: string; title: string; expenseDate: string; outstanding: ReturnType<typeof money>; status: string; openReportId: string | null };
    const iOwe = new Map<string, { counterparty: { memberId: string; name: string; joined: boolean; upiId: string | null }; items: Item[] }>();
    const owedToMe = new Map<string, { counterparty: { memberId: string; name: string; joined: boolean }; items: Item[] }>();

    for (const s of shares) {
      const out = paise(s.outstandingAmount);
      const report = s.paymentReports[0] ?? null;
      const item: Item = {
        shareId: s.id,
        expenseId: s.expense.id,
        title: s.expense.title,
        expenseDate: s.expense.expenseDate.toISOString(),
        outstanding: money(out),
        status: shareStatus(out, !!report),
        openReportId: report?.id ?? null,
      };
      if (s.memberId === memberId) {
        const key = s.creditorMemberId;
        if (!iOwe.has(key)) {
          iOwe.set(key, {
            counterparty: { memberId: key, name: s.creditor.displayName, joined: s.creditor.status === 'ACTIVE', upiId: s.creditor.user?.upiId ?? null },
            items: [],
          });
        }
        iOwe.get(key)!.items.push(item);
      } else {
        const key = s.memberId;
        if (!owedToMe.has(key)) owedToMe.set(key, { counterparty: { memberId: key, name: s.member.displayName, joined: s.member.status === 'ACTIVE' }, items: [] });
        owedToMe.get(key)!.items.push(item);
      }
    }

    const summarise = <T extends { items: Item[] }>(g: T) => {
      const total = sum(g.items.map((i) => i.outstanding.paise));
      const pending = sum(g.items.filter((i) => i.status === 'PENDING').map((i) => i.outstanding.paise));
      return { ...g, total: money(total), pendingTotal: money(pending), reportedTotal: money(total - pending) };
    };

    const owe = [...iOwe.values()].map((g) => {
      const s = summarise(g);
      const vpa = g.counterparty.upiId;
      // UPI link for the not-yet-reported part only. Opening it proves nothing; payment is confirmed by the creditor.
      const upiLink =
        vpa && isValidVpa(vpa) && s.pendingTotal.paise > 0
          ? buildUpiLink({ vpa, payeeName: g.counterparty.name, amount: s.pendingTotal.paise, note: `Evenly - ${groupName}` })
          : null;
      return { ...s, upiLink };
    });
    const owed = [...owedToMe.values()].map(summarise);
    const youOwe = sum(owe.map((g) => g.total.paise));
    const owedToYou = sum(owed.map((g) => g.total.paise));
    return { totals: { youOwe: money(youOwe), owedToYou: money(owedToYou), net: money(owedToYou - youOwe) }, iOwe: owe, owedToMe: owed };
  }

  /** Net position per group for one user (positive = owed to them). */
  async netByGroupForUser(userId: string): Promise<Map<string, number>> {
    const rows = await this.prisma.$queryRaw<{ group_id: string; net: string }[]>`
      SELECT e.group_id,
             (COALESCE(SUM(s.outstanding_amount) FILTER (WHERE c.user_id = ${userId}::uuid), 0)
            - COALESCE(SUM(s.outstanding_amount) FILTER (WHERE d.user_id = ${userId}::uuid), 0))::text AS net
      FROM expense_shares s
      JOIN expenses e ON e.id = s.expense_id
      JOIN group_members d ON d.id = s.member_id
      JOIN group_members c ON c.id = s.creditor_member_id
      WHERE e.status = 'ACTIVE' AND s.outstanding_amount > 0
        AND (d.user_id = ${userId}::uuid OR c.user_id = ${userId}::uuid)
      GROUP BY e.group_id`;
    return new Map(rows.map((r) => [r.group_id, fromDecimal(r.net, true)]));
  }

  async userSummary(userId: string) {
    const rows = await this.prisma.$queryRaw<{ you_owe: string; owed_to_you: string }[]>`
      SELECT COALESCE(SUM(s.outstanding_amount) FILTER (WHERE d.user_id = ${userId}::uuid), 0)::text AS you_owe,
             COALESCE(SUM(s.outstanding_amount) FILTER (WHERE c.user_id = ${userId}::uuid), 0)::text AS owed_to_you
      FROM expense_shares s
      JOIN expenses e ON e.id = s.expense_id
      JOIN group_members d ON d.id = s.member_id
      JOIN group_members c ON c.id = s.creditor_member_id
      WHERE e.status = 'ACTIVE' AND s.outstanding_amount > 0 AND d.status <> 'LEFT' AND c.status <> 'LEFT'`;
    const youOwe = fromDecimal(rows[0]?.you_owe ?? '0');
    const owedToYou = fromDecimal(rows[0]?.owed_to_you ?? '0');
    const [awaitingMyConfirmation, awaitingOthers] = await Promise.all([
      this.prisma.paymentReport.count({ where: { status: 'REPORTED', share: { creditor: { userId }, expense: { status: 'ACTIVE' } } } }),
      this.prisma.paymentReport.count({ where: { status: 'REPORTED', share: { member: { userId }, expense: { status: 'ACTIVE' } } } }),
    ]);
    return {
      youOwe: money(youOwe),
      owedToYou: money(owedToYou),
      net: money(owedToYou - youOwe),
      awaitingMyConfirmation,
      awaitingOthers,
    };
  }

  /** The caller's own payment history: reports they made or received, with outcomes. */
  async userTransactions(userId: string) {
    const reports = await this.prisma.paymentReport.findMany({
      where: { OR: [{ share: { member: { userId } } }, { share: { creditor: { userId } } }] },
      orderBy: { reportedAt: 'desc' },
      take: 100,
      include: {
        share: {
          include: {
            expense: { select: { id: true, title: true, groupId: true, group: { select: { name: true } } } },
            member: { select: { displayName: true, userId: true } },
            creditor: { select: { displayName: true, userId: true } },
          },
        },
      },
    });
    return {
      items: reports.map((r) => {
        const outgoing = r.share.member.userId === userId;
        return {
          reportId: r.id,
          direction: outgoing ? 'PAID' : 'RECEIVED',
          counterparty: outgoing ? r.share.creditor.displayName : r.share.member.displayName,
          amount: money(paise(r.amount)),
          status: r.status,
          reportedAt: r.reportedAt.toISOString(),
          reviewedAt: r.reviewedAt?.toISOString() ?? null,
          expense: { id: r.share.expense.id, title: r.share.expense.title },
          group: { id: r.share.expense.groupId, name: r.share.expense.group.name },
        };
      }),
    };
  }
}
