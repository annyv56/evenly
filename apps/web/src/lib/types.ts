import type { Money } from './api';

export interface User {
  id: string;
  name: string | null;
  mobile: string;
  mobileMasked: string;
  email: string | null;
  upiId: string | null;
  accountType: 'GUEST' | 'REGISTERED';
  profileComplete: boolean;
}

export interface Totals {
  youOwe: Money;
  owedToYou: Money;
  net: Money;
}

export interface GroupSummary {
  id: string;
  name: string;
  memberCount: number;
  members: { id: string; name: string; status: string; isMe: boolean }[];
  myNet: Money;
  lastActivityAt: string;
  isCreator: boolean;
}

export interface GroupMember {
  id: string;
  name: string;
  status: 'INVITED' | 'ACTIVE' | 'LEFT';
  membershipType: 'GUEST' | 'REGISTERED';
  isMe: boolean;
  isCreator: boolean;
  mobile: string;
}

export interface GroupDetail {
  id: string;
  name: string;
  createdBy: string | null;
  isCreator: boolean;
  myMemberId: string;
  totalRecorded: Money;
  expenseCount: number;
  myBalance: Totals;
  members: GroupMember[];
}

export interface ExpenseListItem {
  id: string;
  title: string;
  total: Money;
  expenseDate: string;
  createdAt: string;
  status: 'ACTIVE' | 'CANCELLED';
  payers: { name: string; isMe: boolean }[];
  participantCount: number;
  me: { involved: boolean; share: Money; paid: Money; net: Money; outstanding: Money };
  group?: { id: string; name: string };
}

export type ShareStatus = 'PENDING' | 'REPORTED' | 'SETTLED' | 'CANCELLED';

export interface ExpenseDetail {
  id: string;
  group: { id: string; name: string };
  title: string;
  description: string | null;
  total: Money;
  expenseDate: string;
  createdAt: string;
  createdBy: string | null;
  status: 'ACTIVE' | 'CANCELLED';
  splitType: 'EQUAL' | 'CUSTOM';
  version: number;
  canEdit: boolean;
  payers: { memberId: string; name: string; amount: Money; isMe: boolean }[];
  participants: { memberId: string; name: string; isMe: boolean; share: Money | null }[];
  me: { memberId: string; involved: boolean; paid: Money; share: Money; net: Money };
  relations: {
    shareId: string;
    direction: 'I_OWE' | 'OWED_TO_ME';
    counterparty: { memberId: string; name: string };
    amount: Money;
    outstanding: Money;
    status: ShareStatus;
    openReportId: string | null;
  }[];
}

export interface BalanceItem {
  shareId: string;
  expenseId: string;
  title: string;
  expenseDate: string;
  outstanding: Money;
  status: ShareStatus;
  openReportId: string | null;
}

export interface MyBalance {
  totals: Totals;
  iOwe: {
    counterparty: { memberId: string; name: string; joined: boolean; upiId: string | null };
    items: BalanceItem[];
    total: Money;
    pendingTotal: Money;
    reportedTotal: Money;
    upiLink: string | null;
  }[];
  owedToMe: {
    counterparty: { memberId: string; name: string; joined: boolean };
    items: BalanceItem[];
    total: Money;
    pendingTotal: Money;
    reportedTotal: Money;
  }[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface ReceiptDraft {
  title: string | null;
  amount: string | null;
  expenseDate: string | null;
  note: string | null;
  merchant: string | null;
  currency: string | null;
  subtotal: string | null;
  tax: string | null;
  items: { description: string; quantity: string | null; amount: string | null }[];
  warnings: string[];
}
