import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Clock } from '../common/clock.ts';
import { Errors } from '../common/errors.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { MetricsService } from './metrics.service.ts';

export const CHANNELS = ['WhatsApp', 'In person', 'Instagram', 'Phone call', 'College/office', 'Came on their own', 'Other'] as const;
export const OUTREACH_STATUSES = ['APPROACHED', 'INTERESTED', 'DECLINED', 'SIGNED_UP'] as const;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-15');
const text = (max: number) => z.string().trim().max(max);
/** Names and notes only: this log is shown in exports, so phone numbers are refused. */
const noPhone = (v: string) => !/(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/.test(v);
const safe = (max: number) => text(max).refine(noPhone, "Please don't store phone numbers here.");

export const outreachSchema = z.object({
  label: safe(120).min(1, 'Give the group a name, e.g. "College friends, Pune"'),
  contactName: safe(80).optional().nullable(),
  channel: z.enum(CHANNELS),
  approachedOn: day,
  status: z.enum(OUTREACH_STATUSES).default('APPROACHED'),
  groupId: z.string().uuid().optional().nullable(),
  notes: safe(2000).optional().nullable(),
});
export const outreachPatchSchema = outreachSchema.partial();
export const feedbackSchema = z.object({
  person: safe(80).min(1, 'Who said it? A first name or role is enough.'),
  heardOn: day,
  notes: safe(4000).min(1, 'Write what they said.'),
});

const toDate = (d: string) => new Date(`${d}T00:00:00Z`);
const fromDate = (d: Date) => d.toISOString().slice(0, 10);

/**
 * The acquisition log the brief asks for: groups approached (entered by hand, since outreach
 * happens outside the app), how many signed up, how many had more than one active member and how
 * many settled within 7 days (worked out from the linked Evenly group). Plus feedback notes.
 */
@Injectable()
export class OutreachService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
    private readonly clock: Clock,
  ) {}

  async list() {
    const [entries, groups] = await Promise.all([
      this.prisma.outreachEntry.findMany({ orderBy: [{ approachedOn: 'desc' }, { createdAt: 'desc' }], include: { feedback: { orderBy: [{ heardOn: 'asc' }, { createdAt: 'asc' }] } } }),
      this.metrics.groups(),
    ]);
    const byId = new Map(groups.items.map((g) => [g.id, g]));
    const items = entries.map((e) => {
      const g = e.groupId ? byId.get(e.groupId) : undefined;
      const signedUp = !!g || e.status === 'SIGNED_UP';
      return {
        id: e.id,
        label: e.label,
        contactName: e.contactName,
        channel: e.channel,
        approachedOn: fromDate(e.approachedOn),
        status: e.status,
        notes: e.notes,
        group: g ? { id: g.id, name: g.name, excluded: g.excluded, joined: g.joined, activeMembers: g.activeMembers, health: g.health } : null,
        signedUp,
        moreThanOneActive: !!g && g.moreThanOneActive,
        settledWithin7Days: !!g && g.settledWithin7DaysAny,
        feedback: e.feedback.map((f) => ({ id: f.id, person: f.person, heardOn: fromDate(f.heardOn), notes: f.notes })),
      };
    });
    const people = (i: (typeof items)[number]) => new Set(i.feedback.map((f) => f.person.trim().toLowerCase())).size;
    return {
      asOf: this.clock.now().toISOString(),
      channels: CHANNELS,
      summary: {
        approached: items.length,
        signedUp: items.filter((i) => i.signedUp).length,
        moreThanOneActive: items.filter((i) => i.moreThanOneActive).length,
        settledWithin7Days: items.filter((i) => i.settledWithin7Days).length,
        declined: items.filter((i) => i.status === 'DECLINED').length,
        // The brief: feedback from at least 3 groups, more than one person in each.
        groupsWithFeedbackFrom2People: items.filter((i) => people(i) >= 2).length,
        feedbackNotes: items.reduce((a, i) => a + i.feedback.length, 0),
      },
      items,
      // All Evenly groups, for the "linked Evenly group" picker.
      groups: groups.items.map((g) => ({ id: g.id, name: g.name, createdAt: g.createdAt, excluded: g.excluded })),
    };
  }

  private async checkGroup(groupId: string | null | undefined) {
    if (groupId && !(await this.prisma.group.count({ where: { id: groupId } }))) throw Errors.notFound('Group');
  }

  async create(input: z.infer<typeof outreachSchema>) {
    await this.checkGroup(input.groupId);
    const e = await this.prisma.outreachEntry.create({
      data: { ...input, contactName: input.contactName || null, notes: input.notes || null, groupId: input.groupId ?? null, approachedOn: toDate(input.approachedOn), status: input.groupId ? 'SIGNED_UP' : input.status },
    });
    return { id: e.id };
  }

  async update(id: string, input: z.infer<typeof outreachPatchSchema>) {
    await this.checkGroup(input.groupId);
    const data = {
      ...input,
      ...(input.approachedOn ? { approachedOn: toDate(input.approachedOn) } : {}),
      ...(input.groupId ? { status: 'SIGNED_UP' } : {}),
    };
    const r = await this.prisma.outreachEntry.updateMany({ where: { id }, data });
    if (!r.count) throw Errors.notFound('Entry');
    return { id };
  }

  async remove(id: string) {
    const r = await this.prisma.outreachEntry.deleteMany({ where: { id } });
    if (!r.count) throw Errors.notFound('Entry');
  }

  async addFeedback(outreachId: string, input: z.infer<typeof feedbackSchema>) {
    if (!(await this.prisma.outreachEntry.count({ where: { id: outreachId } }))) throw Errors.notFound('Entry');
    const f = await this.prisma.feedbackNote.create({ data: { outreachId, person: input.person, heardOn: toDate(input.heardOn), notes: input.notes } });
    return { id: f.id };
  }

  async removeFeedback(id: string) {
    const r = await this.prisma.feedbackNote.deleteMany({ where: { id } });
    if (!r.count) throw Errors.notFound('Note');
  }
}
