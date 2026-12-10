/** All money values are stored in minor units (paise / cents) to avoid rounding drift. */
export type Money = number;

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';

export type GroupCategory = 'Friends' | 'Trips' | 'Office' | 'Other';

export interface Member {
  id: string;
  name: string;
  /** Tailwind classes for the avatar background + text. */
  color: string;
}

export interface Group {
  id: string;
  name: string;
  category: GroupCategory;
  memberIds: string[];
  createdAt: string;
}

export interface Expense {
  id: string;
  groupId: string;
  title: string;
  amount: Money;
  paidBy: string;
  participantIds: string[];
  note?: string;
  createdAt: string;
}

/**
 * A settlement is created by the person who owes ("from") and only counts
 * towards balances once the person receiving the money ("to") confirms it.
 */
export type SettlementStatus = 'pending' | 'confirmed';

export interface Settlement {
  id: string;
  groupId: string;
  fromId: string;
  toId: string;
  amount: Money;
  status: SettlementStatus;
  createdAt: string;
}

export interface NotificationPrefs {
  newExpenses: boolean;
  settlementUpdates: boolean;
  groupInvites: boolean;
  monthlySummary: boolean;
}

export interface Profile {
  name: string;
  email: string;
  phone: string;
}

export interface Preferences {
  currency: CurrencyCode;
  notifications: NotificationPrefs;
}
