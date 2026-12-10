import { Injectable, Logger } from '@nestjs/common';
import { allocate, customSplit, equalSplit, formatINR, MoneyError, sum, type Allocation, type Paise } from '@evenly/core';
import type { GroupMember, User } from '../generated/prisma/client.ts';
import { Prisma } from '../generated/prisma/client.ts';
import { AuditService } from '../common/audit.service.ts';
import { Clock } from '../common/clock.ts';
import { Errors } from '../common/errors.ts';
import { dec, money, paise } from '../common/money.ts';
import { PrismaService, type Tx } from '../prisma/prisma.service.ts';
import { MembershipService } from '../groups/membership.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';
import type { ExpenseInput } from './schemas.ts';
import { shareStatus } from './share-status.ts';

interface Computed {
  total: Paise;
  payments: { memberId: string; amount: Paise }[];
  rows: Allocation[];
  /** Total share per participant (may span several creditors). */
  shareByMember: Map<string, Paise>;
}

@Injectable()
export class ExpensesService {
  private readonly logger = new Logger(ExpensesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: MembershipService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  /** Pure calculation + membership validation. Throws friendly 400s; never touches the DB for writes. */
  private compute(input: ExpenseInput, members: GroupMember[]): Computed {
    const byId = new Map(members.filter((m) => m.status !== 'LEFT').map((m) => [m.id, m]));
    const order = new Map(members.map((m, i) => [m.id, i]));
    const check = (ids: string[], what: string) => {
      for (const id of ids) if (!byId.has(id)) throw Errors.badRequest('MEMBER_NOT_IN_GROUP', `Every ${what} must be a member of this group.`);
    };
    try {
      const payerIds = input.payers.map((p) => p.memberId);
      check(payerIds, 'payer');
      const paid = sum(input.payers.map((p) => p.amount));
      if (paid !== input.amount) {
        throw Errors.badRequest('PAYER_TOTAL_MISMATCH', `Amounts paid add up to ${formatINR(paid)} but the expense total is ${formatINR(input.amount)}.`);
      }

      let shares;
      if (input.splitType === 'EQUAL') {
        const ids = [...new Set(input.participants!)];
        check(ids, 'participant');
        // Deterministic rounding: leftover paise go to members in the order they were added to the group.
        ids.sort((a, b) => order.get(a)! - order.get(b)!);
        shares = equalSplit(input.amount, ids);
      } else {
        check(input.shares!.map((s) => s.memberId), 'participant');
        shares = customSplit(input.amount, input.shares!);
      }
      const payments = input.payers.filter((p) => p.amount > 0);
      const rows = allocate(payments, shares);
      return { total: input.amount, payments, rows, shareByMember: new Map(shares.map((s) => [s.memberId, s.amount])) };
    } catch (e) {
      if (e instanceof MoneyError) throw Errors.badRequest('INVALID_SPLIT', e.message);
      throw e;
    }
  }

  async create(groupId: string, user: User, input: ExpenseInput, idempotencyKey?: string) {
    const me = await this.membership.requireActive(groupId, user.id);
    if (idempotencyKey) {
      const existing = await this.prisma.expense.findUnique({ where: { createdById_idempotencyKey: { createdById: user.id, idempotencyKey } } });
      if (existing) {
        if (existing.groupId !== groupId) throw Errors.conflict('IDEMPOTENCY_KEY_REUSED', 'This request was already used for a different group.');
        return this.detail(existing.id, user);
      }
    }
    const members = await this.prisma.groupMember.findMany({ where: { groupId }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
    const c = this.compute(input, members);

    let expenseId: string;
    try {
      expenseId = await this.prisma.tx(async (tx) => {
        const expense = await tx.expense.create({
          data: {
            groupId,
            title: input.title,
            description: input.description || null,
            totalAmount: dec(c.total),
            currency: 'INR',
            expenseDate: input.expenseDate,
            createdById: user.id,
            splitType: input.splitType,
            category: input.category || null,
            receiptReference: input.receiptReference || null,
            idempotencyKey: idempotencyKey ?? null,
            createdAt: this.clock.now(),
          },
        });
        await this.writeLedger(tx, expense.id, c);
        await this.audit.log(tx, {
          actorUserId: user.id,
          action: 'EXPENSE_CREATED',
          entityType: 'expense',
          entityId: expense.id,
          groupId,
          data: this.snapshot(input, c),
        });
        await this.notifyShares(tx, { expenseId: expense.id, title: input.title, actorName: me.displayName, actorUserId: user.id, rows: c.rows, members, kind: 'ADDED', version: 1 });
        return expense.id;
      });
    } catch (e) {
      // Two identical retries racing: the unique (created_by, idempotency_key) lets exactly one win.
      if (idempotencyKey && e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const existing = await this.prisma.expense.findUniqueOrThrow({ where: { createdById_idempotencyKey: { createdById: user.id, idempotencyKey } } });
        return this.detail(existing.id, user);
      }
      throw e;
    }
    return this.detail(expenseId, user);
  }

  private async writeLedger(tx: Tx, expenseId: string, c: Computed) {
    await tx.expensePayment.createMany({ data: c.payments.map((p) => ({ expenseId, payerMemberId: p.memberId, amount: dec(p.amount) })) });
    await tx.expenseShare.createMany({
      data: c.rows.map((r) => ({
        expenseId,
        memberId: r.debtorId,
        creditorMemberId: r.creditorId,
        shareAmount: dec(r.amount),
        outstandingAmount: dec(r.debtorId === r.creditorId ? 0 : r.amount),
        createdAt: this.clock.now(),
        remindersNotBefore: this.clock.now(),
      })),
    });
  }

  private snapshot(input: ExpenseInput, c: Computed) {
    return {
      title: input.title,
      total: dec(c.total),
      splitType: input.splitType,
      payments: c.payments.map((p) => ({ memberId: p.memberId, amount: dec(p.amount) })),
      allocations: c.rows.map((r) => ({ debtor: r.debtorId, creditor: r.creditorId, amount: dec(r.amount) })),
    };
  }

  /** Private, per-person notifications: each debtor hears only about their own amount. */
  private async notifyShares(
    tx: Tx,
    n: { expenseId: string; title: string; actorName: string; actorUserId: string; rows: Allocation[]; members: GroupMember[]; kind: 'ADDED' | 'UPDATED'; version: number; changedOnly?: Set<string> },
  ) {
    const owedByDebtor = new Map<string, Paise>();
    for (const r of n.rows) if (r.debtorId !== r.creditorId) owedByDebtor.set(r.debtorId, (owedByDebtor.get(r.debtorId) ?? 0) + r.amount);
    for (const [memberId, owed] of owedByDebtor) {
      if (n.changedOnly && !n.changedOnly.has(memberId)) continue;
      const m = n.members.find((x) => x.id === memberId);
      if (!m?.userId || m.userId === n.actorUserId || m.status !== 'ACTIVE') continue; // unclaimed invitees get their invitation link instead
      await this.notifications.notify(tx, {
        userId: m.userId,
        type: n.kind === 'ADDED' ? 'EXPENSE_ADDED' : 'EXPENSE_UPDATED',
        title: n.kind === 'ADDED' ? `${n.actorName} added “${n.title}”` : `“${n.title}” was updated`,
        message: `Your share is ${formatINR(owed)}. Settle whenever you're ready.`,
        referenceId: n.expenseId,
        link: `/expenses/${n.expenseId}`,
        dedupeKey: `expense-${n.kind.toLowerCase()}:${n.expenseId}:v${n.version}:${memberId}`,
        channels: n.kind === 'ADDED' ? ['SMS'] : [],
      });
    }
  }

  /** Lock the expense and refuse changes that would silently rewrite money already in motion. */
  private async lockForChange(tx: Tx, expenseId: string) {
    const [row] = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM expenses WHERE id = ${expenseId}::uuid FOR UPDATE`;
    if (row?.status !== 'ACTIVE') throw Errors.conflict('EXPENSE_CANCELLED', 'This expense has been cancelled.');
    const [open, settled] = await Promise.all([
      tx.paymentReport.count({ where: { status: 'REPORTED', share: { expenseId } } }),
      tx.settlement.count({ where: { share: { expenseId } } }),
    ]);
    if (open > 0) throw Errors.conflict('PAYMENT_PENDING_CONFIRMATION', "Someone has reported a payment for this expense. It can't be changed until that payment is confirmed or rejected.");
    if (settled > 0) throw Errors.conflict('EXPENSE_HAS_SETTLEMENTS', "Part of this expense has already been settled, so it can't be changed. Add a separate correction expense instead.");
  }

  private async requireEditable(expenseId: string, user: User) {
    const expense = await this.prisma.expense.findUnique({ where: { id: expenseId }, include: { group: true } });
    if (!expense) throw Errors.notFound('Expense');
    await this.membership.requireActive(expense.groupId, user.id);
    if (expense.createdById !== user.id && expense.group.createdById !== user.id) {
      throw Errors.forbidden('NOT_EXPENSE_OWNER', 'Only the person who added this expense or the group creator can change it.');
    }
    if (expense.status !== 'ACTIVE') throw Errors.conflict('EXPENSE_CANCELLED', 'This expense has been cancelled.');
    return expense;
  }

  async update(expenseId: string, user: User, input: ExpenseInput) {
    const expense = await this.requireEditable(expenseId, user);
    const members = await this.prisma.groupMember.findMany({ where: { groupId: expense.groupId }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
    const me = members.find((m) => m.userId === user.id)!;
    const c = this.compute(input, members);

    await this.prisma.tx(async (tx) => {
      await this.lockForChange(tx, expenseId);
      const before = await tx.expenseShare.findMany({ where: { expenseId } });
      const prevPayments = await tx.expensePayment.findMany({ where: { expenseId } });
      const key = (d: string, cr: string) => `${d}|${cr}`;
      const next = new Map(c.rows.map((r) => [key(r.debtorId, r.creditorId), r]));

      // Update in place where the debtor->creditor pair survives (keeps its reminder history), delete removed pairs, add new ones.
      for (const s of before) {
        const r = next.get(key(s.memberId, s.creditorMemberId));
        if (!r) await tx.expenseShare.delete({ where: { id: s.id } });
        else {
          await tx.expenseShare.update({
            where: { id: s.id },
            data: { shareAmount: dec(r.amount), outstandingAmount: dec(r.debtorId === r.creditorId ? 0 : r.amount) },
          });
          next.delete(key(s.memberId, s.creditorMemberId));
        }
      }
      if (next.size) {
        await tx.expenseShare.createMany({
          data: [...next.values()].map((r) => ({
            expenseId,
            memberId: r.debtorId,
            creditorMemberId: r.creditorId,
            shareAmount: dec(r.amount),
            outstandingAmount: dec(r.debtorId === r.creditorId ? 0 : r.amount),
            createdAt: this.clock.now(),
            remindersNotBefore: this.clock.now(),
          })),
        });
      }
      await tx.expensePayment.deleteMany({ where: { expenseId } });
      await tx.expensePayment.createMany({ data: c.payments.map((p) => ({ expenseId, payerMemberId: p.memberId, amount: dec(p.amount) })) });
      const updated = await tx.expense.update({
        where: { id: expenseId },
        data: {
          title: input.title,
          description: input.description || null,
          totalAmount: dec(c.total),
          expenseDate: input.expenseDate,
          splitType: input.splitType,
          category: input.category || null,
          receiptReference: input.receiptReference || null,
          version: { increment: 1 },
        },
      });

      // Who now owes a different amount than before?
      const owed = (rows: { debtor: string; creditor: string; amount: Paise }[]) => {
        const m = new Map<string, Paise>();
        for (const r of rows) if (r.debtor !== r.creditor) m.set(r.debtor, (m.get(r.debtor) ?? 0) + r.amount);
        return m;
      };
      const prevOwed = owed(before.map((s) => ({ debtor: s.memberId, creditor: s.creditorMemberId, amount: paise(s.shareAmount) })));
      const nextOwed = owed(c.rows.map((r) => ({ debtor: r.debtorId, creditor: r.creditorId, amount: r.amount })));
      const changed = new Set([...prevOwed.keys(), ...nextOwed.keys()].filter((id) => prevOwed.get(id) !== nextOwed.get(id)));

      await this.audit.log(tx, {
        actorUserId: user.id,
        action: 'EXPENSE_EDITED',
        entityType: 'expense',
        entityId: expenseId,
        groupId: expense.groupId,
        data: {
          version: updated.version,
          before: {
            title: expense.title,
            total: expense.totalAmount.toFixed(2),
            payments: prevPayments.map((p) => ({ memberId: p.payerMemberId, amount: p.amount.toFixed(2) })),
            allocations: before.map((s) => ({ debtor: s.memberId, creditor: s.creditorMemberId, amount: s.shareAmount.toFixed(2) })),
          },
          after: this.snapshot(input, c),
        },
      });
      await this.notifyShares(tx, { expenseId, title: input.title, actorName: me.displayName, actorUserId: user.id, rows: c.rows, members, kind: 'UPDATED', version: updated.version, changedOnly: changed });
      // People removed from the expense entirely.
      for (const id of changed) {
        if (nextOwed.has(id)) continue;
        const m = members.find((x) => x.id === id);
        if (!m?.userId || m.userId === user.id) continue;
        await this.notifications.notify(tx, {
          userId: m.userId,
          type: 'EXPENSE_UPDATED',
          title: `“${input.title}” was updated`,
          message: "You no longer owe anything for this expense.",
          referenceId: expenseId,
          link: `/expenses/${expenseId}`,
          dedupeKey: `expense-updated:${expenseId}:v${updated.version}:${id}`,
        });
      }
    });
    return this.detail(expenseId, user);
  }

  async cancel(expenseId: string, user: User) {
    const expense = await this.requireEditable(expenseId, user);
    await this.prisma.tx(async (tx) => {
      await this.lockForChange(tx, expenseId);
      await tx.expense.update({ where: { id: expenseId }, data: { status: 'CANCELLED', cancelledAt: this.clock.now(), version: { increment: 1 } } });
      // Any scheduled reminders for this expense become void (the worker also re-checks status before sending).
      await tx.reminderEvent.updateMany({ where: { share: { expenseId }, status: 'PENDING' }, data: { status: 'SKIPPED', skipReason: 'expense_cancelled' } });
      await this.audit.log(tx, { actorUserId: user.id, action: 'EXPENSE_CANCELLED', entityType: 'expense', entityId: expenseId, groupId: expense.groupId, data: { title: expense.title, total: expense.totalAmount.toFixed(2) } });
      const debtors = await tx.expenseShare.findMany({
        where: { expenseId, outstandingAmount: { gt: 0 } },
        select: { member: { select: { id: true, userId: true, status: true } } },
        distinct: ['memberId'],
      });
      for (const d of debtors) {
        if (!d.member.userId || d.member.userId === user.id || d.member.status !== 'ACTIVE') continue;
        await this.notifications.notify(tx, {
          userId: d.member.userId,
          type: 'EXPENSE_CANCELLED',
          title: `“${expense.title}” was cancelled`,
          message: 'You no longer owe anything for this expense.',
          referenceId: expenseId,
          link: `/expenses/${expenseId}`,
          dedupeKey: `expense-cancelled:${expenseId}:${d.member.id}`,
        });
      }
    });
    return this.detail(expenseId, user);
  }

  /**
   * Expense detail, filtered by who's asking:
   * - any group member sees title, total, date, payers and participant names (shared history);
   * - people involved (paid or participated) also see each participant's share;
   * - payment status is shown only for the share rows where the caller is the debtor or the creditor.
   */
  async detail(expenseId: string, user: User) {
    const expense = await this.prisma.expense.findUnique({
      where: { id: expenseId },
      include: {
        group: { select: { id: true, name: true, createdById: true } },
        payments: { include: { payer: { select: { id: true, displayName: true } } } },
        shares: {
          include: {
            member: { select: { id: true, displayName: true, createdAt: true } },
            creditor: { select: { id: true, displayName: true } },
            paymentReports: { where: { status: 'REPORTED' }, select: { id: true } },
          },
        },
      },
    });
    if (!expense) throw Errors.notFound('Expense');
    const me = await this.membership.requireActive(expense.groupId, user.id).catch(() => {
      throw Errors.notFound('Expense');
    });
    const creator = await this.prisma.user.findUnique({ where: { id: expense.createdById }, select: { name: true } });

    const shareOf = new Map<string, { name: string; amount: Paise; order: number }>();
    for (const s of expense.shares) {
      const cur = shareOf.get(s.memberId) ?? { name: s.member.displayName, amount: 0, order: s.member.createdAt.getTime() };
      cur.amount += paise(s.shareAmount);
      shareOf.set(s.memberId, cur);
    }
    const myPaid = sum(expense.payments.filter((p) => p.payerMemberId === me.id).map((p) => paise(p.amount)));
    const myShare = shareOf.get(me.id)?.amount ?? 0;
    const involved = myPaid > 0 || myShare > 0;

    const relations = expense.shares
      .filter((s) => s.memberId !== s.creditorMemberId && (s.memberId === me.id || s.creditorMemberId === me.id))
      .map((s) => {
        const iOwe = s.memberId === me.id;
        const out = paise(s.outstandingAmount);
        return {
          shareId: s.id,
          direction: iOwe ? ('I_OWE' as const) : ('OWED_TO_ME' as const),
          counterparty: iOwe ? { memberId: s.creditorMemberId, name: s.creditor.displayName } : { memberId: s.memberId, name: s.member.displayName },
          amount: money(paise(s.shareAmount)),
          outstanding: money(out),
          status: expense.status === 'CANCELLED' ? 'CANCELLED' : shareStatus(out, s.paymentReports.length > 0),
          openReportId: s.paymentReports[0]?.id ?? null,
        };
      });

    return {
      id: expense.id,
      group: { id: expense.group.id, name: expense.group.name },
      title: expense.title,
      description: expense.description,
      total: money(paise(expense.totalAmount)),
      currency: expense.currency,
      expenseDate: expense.expenseDate.toISOString(),
      createdAt: expense.createdAt.toISOString(),
      createdBy: creator?.name ?? null,
      status: expense.status,
      splitType: expense.splitType,
      category: expense.category,
      version: expense.version,
      canEdit: expense.status === 'ACTIVE' && (expense.createdById === user.id || expense.group.createdById === user.id),
      payers: expense.payments.map((p) => ({ memberId: p.payerMemberId, name: p.payer.displayName, amount: money(paise(p.amount)), isMe: p.payerMemberId === me.id })),
      participants: [...shareOf.entries()]
        .sort((a, b) => a[1].order - b[1].order)
        .map(([memberId, v]) => ({ memberId, name: v.name, isMe: memberId === me.id, share: involved ? money(v.amount) : null })),
      me: { memberId: me.id, involved, paid: money(myPaid), share: money(myShare), net: money(myPaid - myShare) },
      relations,
    };
  }

  /** Shared expense history for a group (paginated). Per-person amounts only for the caller. */
  async list(groupId: string, user: User, opts: { cursor?: string; limit: number; mine?: boolean }) {
    const me = await this.membership.requireActive(groupId, user.id);
    const where: Prisma.ExpenseWhereInput = {
      groupId,
      ...(opts.mine ? { OR: [{ shares: { some: { memberId: me.id } } }, { payments: { some: { payerMemberId: me.id } } }] } : {}),
    };
    const items = await this.prisma.expense.findMany({
      where,
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      take: opts.limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      include: {
        payments: { include: { payer: { select: { displayName: true } } } },
        shares: { select: { memberId: true, creditorMemberId: true, shareAmount: true, outstandingAmount: true } },
      },
    });
    const page = items.slice(0, opts.limit);
    return {
      items: page.map((e) => {
        const myShare = sum(e.shares.filter((s) => s.memberId === me.id).map((s) => paise(s.shareAmount)));
        const myPaid = sum(e.payments.filter((p) => p.payerMemberId === me.id).map((p) => paise(p.amount)));
        const myOutstanding = sum(e.shares.filter((s) => s.memberId === me.id).map((s) => paise(s.outstandingAmount)));
        return {
          id: e.id,
          title: e.title,
          total: money(paise(e.totalAmount)),
          expenseDate: e.expenseDate.toISOString(),
          createdAt: e.createdAt.toISOString(),
          status: e.status,
          payers: e.payments.map((p) => ({ name: p.payer.displayName, isMe: p.payerMemberId === me.id })),
          participantCount: new Set(e.shares.map((s) => s.memberId)).size,
          me: { involved: myShare > 0 || myPaid > 0, share: money(myShare), paid: money(myPaid), net: money(myPaid - myShare), outstanding: money(myOutstanding) },
        };
      }),
      nextCursor: items.length > opts.limit ? page[page.length - 1]!.id : null,
    };
  }

  /** Dashboard: latest expenses across the caller's groups, with only the caller's own amounts. */
  async recentForUser(user: User, limit = 5) {
    const memberships = await this.prisma.groupMember.findMany({ where: { userId: user.id, status: 'ACTIVE' }, select: { id: true, groupId: true } });
    const memberIdByGroup = new Map(memberships.map((m) => [m.groupId, m.id]));
    const items = await this.prisma.expense.findMany({
      where: { groupId: { in: [...memberIdByGroup.keys()] }, status: 'ACTIVE' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: {
        group: { select: { id: true, name: true } },
        payments: { include: { payer: { select: { displayName: true } } } },
        shares: { select: { memberId: true, shareAmount: true, outstandingAmount: true } },
      },
    });
    return {
      items: items.map((e) => {
        const me = memberIdByGroup.get(e.groupId)!;
        const share = sum(e.shares.filter((s) => s.memberId === me).map((s) => paise(s.shareAmount)));
        const paid = sum(e.payments.filter((p) => p.payerMemberId === me).map((p) => paise(p.amount)));
        const outstanding = sum(e.shares.filter((s) => s.memberId === me).map((s) => paise(s.outstandingAmount)));
        return {
          id: e.id,
          title: e.title,
          total: money(paise(e.totalAmount)),
          expenseDate: e.expenseDate.toISOString(),
          createdAt: e.createdAt.toISOString(),
          status: e.status,
          group: e.group,
          payers: e.payments.map((p) => ({ name: p.payer.displayName, isMe: p.payerMemberId === me })),
          participantCount: new Set(e.shares.map((s) => s.memberId)).size,
          me: { involved: share > 0 || paid > 0, share: money(share), paid: money(paid), net: money(paid - share), outstanding: money(outstanding) },
        };
      }),
    };
  }

  /** Share rows of one expense that involve the caller. */
  async myShares(expenseId: string, user: User) {
    const d = await this.detail(expenseId, user);
    return { items: d.relations };
  }
}
