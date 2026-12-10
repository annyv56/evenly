import { useMemo } from 'react';
import { balancesForUser, groupDebts, totals, userNetInGroup } from '../lib/balances';
import { formatMoney } from '../lib/format';
import { useStore } from './AppStore';

/** Shared derived data so pages don't repeat balance maths. */
export function useBalances() {
  const { currentUserId, groups, expenses, settlements } = useStore();
  return useMemo(() => {
    const people = balancesForUser(currentUserId, groups, expenses, settlements);
    return { people, ...totals(people) };
  }, [currentUserId, groups, expenses, settlements]);
}

export function useGroupSummary(groupId: string) {
  const { currentUserId, expenses, settlements } = useStore();
  return useMemo(() => {
    const gExpenses = expenses.filter((e) => e.groupId === groupId);
    const gSettlements = settlements.filter((s) => s.groupId === groupId);
    return {
      expenses: gExpenses,
      settlements: gSettlements,
      debts: groupDebts(gExpenses, gSettlements),
      yourNet: userNetInGroup(currentUserId, gExpenses, gSettlements),
      total: gExpenses.reduce((s, e) => s + e.amount, 0),
    };
  }, [currentUserId, expenses, settlements, groupId]);
}

export function usePendingSettlements() {
  const { currentUserId, settlements } = useStore();
  return useMemo(() => {
    const pending = settlements.filter((s) => s.status === 'pending');
    return {
      toConfirm: pending.filter((s) => s.toId === currentUserId),
      awaiting: pending.filter((s) => s.fromId === currentUserId),
    };
  }, [currentUserId, settlements]);
}

export function useMoney() {
  const { preferences } = useStore();
  return (minor: number) => formatMoney(minor, preferences.currency);
}
