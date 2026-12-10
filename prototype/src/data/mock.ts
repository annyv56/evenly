import type { Expense, Group, Member, Preferences, Profile, Settlement } from '../types';

export const CURRENT_USER_ID = 'me';

/** Mock timestamps are relative to "now" so the prototype always feels current. */
function ago(days: number, hours = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hours);
  return d.toISOString();
}

const rs = (rupees: number) => Math.round(rupees * 100);

export const members: Member[] = [
  { id: 'me', name: 'Aarav Shah', color: 'bg-brand-100 text-brand-800' },
  { id: 'priya', name: 'Priya Nair', color: 'bg-rose-100 text-rose-700' },
  { id: 'rohan', name: 'Rohan Mehta', color: 'bg-sky-100 text-sky-700' },
  { id: 'ananya', name: 'Ananya Iyer', color: 'bg-violet-100 text-violet-700' },
  { id: 'kabir', name: 'Kabir Singh', color: 'bg-amber-100 text-amber-800' },
  { id: 'meera', name: 'Meera Joshi', color: 'bg-teal-100 text-teal-700' },
  { id: 'vikram', name: 'Vikram Rao', color: 'bg-indigo-100 text-indigo-700' },
  { id: 'isha', name: 'Isha Kapoor', color: 'bg-pink-100 text-pink-700' },
  { id: 'dev', name: 'Dev Malhotra', color: 'bg-lime-100 text-lime-800' },
];

export const groups: Group[] = [
  { id: 'goa', name: 'Goa Trip 2026', category: 'Trips', memberIds: ['me', 'priya', 'rohan', 'ananya', 'kabir'], createdAt: ago(20) },
  { id: 'friday', name: 'Friday Dinners', category: 'Friends', memberIds: ['me', 'meera', 'kabir', 'isha'], createdAt: ago(60) },
  { id: 'lunch', name: 'Office Lunch Crew', category: 'Office', memberIds: ['me', 'vikram', 'dev', 'isha'], createdAt: ago(45) },
  { id: 'flat', name: 'Flat 4B', category: 'Other', memberIds: ['me', 'rohan', 'dev'], createdAt: ago(120) },
  { id: 'gift', name: "Meera's Birthday Gift", category: 'Friends', memberIds: ['me', 'priya', 'kabir', 'isha'], createdAt: ago(30) },
];

export const expenses: Expense[] = [
  // Goa trip
  { id: 'e1', groupId: 'goa', title: 'Beach villa (3 nights)', amount: rs(24000), paidBy: 'me', participantIds: ['me', 'priya', 'rohan', 'ananya', 'kabir'], note: 'Booked via the host directly', createdAt: ago(0, 3) },
  { id: 'e2', groupId: 'goa', title: 'Scooter rentals', amount: rs(3600), paidBy: 'rohan', participantIds: ['me', 'priya', 'rohan', 'ananya'], createdAt: ago(1, 2) },
  { id: 'e3', groupId: 'goa', title: 'Seafood dinner at Baga', amount: rs(6200), paidBy: 'priya', participantIds: ['me', 'priya', 'rohan', 'ananya', 'kabir'], createdAt: ago(1, 6) },
  { id: 'e4', groupId: 'goa', title: 'Airport cab', amount: rs(1800), paidBy: 'kabir', participantIds: ['me', 'kabir', 'ananya'], createdAt: ago(2) },

  // Friday dinners
  { id: 'e5', groupId: 'friday', title: 'Pizza night', amount: rs(2480), paidBy: 'meera', participantIds: ['me', 'meera', 'kabir', 'isha'], createdAt: ago(2, 4) },
  { id: 'e6', groupId: 'friday', title: 'Board game café', amount: rs(1600), paidBy: 'me', participantIds: ['me', 'meera', 'kabir', 'isha'], createdAt: ago(9) },
  { id: 'e7', groupId: 'friday', title: 'Biryani takeaway', amount: rs(1980), paidBy: 'isha', participantIds: ['me', 'meera', 'isha'], createdAt: ago(16) },

  // Office lunch
  { id: 'e8', groupId: 'lunch', title: 'Thali Thursday', amount: rs(1320), paidBy: 'vikram', participantIds: ['me', 'vikram', 'dev', 'isha'], createdAt: ago(3) },
  { id: 'e9', groupId: 'lunch', title: 'Team coffee run', amount: rs(780), paidBy: 'me', participantIds: ['me', 'vikram', 'dev'], createdAt: ago(5) },

  // Flat
  { id: 'e10', groupId: 'flat', title: 'Electricity bill — Nov', amount: rs(3450), paidBy: 'me', participantIds: ['me', 'rohan', 'dev'], createdAt: ago(4) },
  { id: 'e11', groupId: 'flat', title: 'Wi-Fi recharge', amount: rs(999), paidBy: 'dev', participantIds: ['me', 'rohan', 'dev'], createdAt: ago(11) },
  { id: 'e12', groupId: 'flat', title: 'Groceries', amount: rs(2130), paidBy: 'rohan', participantIds: ['me', 'rohan', 'dev'], note: 'Monthly staples', createdAt: ago(13) },

  // Gift (fully settled)
  { id: 'e13', groupId: 'gift', title: 'Handmade ceramic set', amount: rs(4800), paidBy: 'priya', participantIds: ['me', 'priya', 'kabir', 'isha'], createdAt: ago(25) },
];

export const settlements: Settlement[] = [
  // Settled in the past — the gift group is all square.
  { id: 's1', groupId: 'gift', fromId: 'me', toId: 'priya', amount: rs(1200), status: 'confirmed', createdAt: ago(22) },
  { id: 's2', groupId: 'gift', fromId: 'kabir', toId: 'priya', amount: rs(1200), status: 'confirmed', createdAt: ago(21) },
  { id: 's3', groupId: 'gift', fromId: 'isha', toId: 'priya', amount: rs(1200), status: 'confirmed', createdAt: ago(20) },
  // Ananya says she paid you — waiting for your confirmation.
  { id: 's4', groupId: 'goa', fromId: 'ananya', toId: 'me', amount: rs(4800), status: 'pending', createdAt: ago(0, 1) },
  // You told Meera you paid — waiting for her confirmation.
  { id: 's5', groupId: 'friday', fromId: 'me', toId: 'meera', amount: rs(220), status: 'pending', createdAt: ago(1) },
];

export const profile: Profile = {
  name: 'Aarav Shah',
  email: 'aarav@example.com',
  phone: '+91 98765 43210',
};

export const preferences: Preferences = {
  currency: 'INR',
  notifications: {
    newExpenses: true,
    settlementUpdates: true,
    groupInvites: true,
    monthlySummary: false,
  },
};
