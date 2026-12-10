import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from 'react';
import * as mock from '../data/mock';
import type { Expense, Group, Member, Preferences, Profile, Settlement } from '../types';

interface State {
  currentUserId: string;
  members: Member[];
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
  profile: Profile;
  preferences: Preferences;
}

type Action =
  | { type: 'addGroup'; group: Group; newMembers: Member[] }
  | { type: 'addExpense'; expense: Expense }
  | { type: 'addSettlements'; settlements: Settlement[] }
  | { type: 'confirmSettlement'; id: string }
  | { type: 'declineSettlement'; id: string }
  | { type: 'updateProfile'; profile: Profile }
  | { type: 'updatePreferences'; preferences: Preferences };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'addGroup':
      return {
        ...state,
        members: [...state.members, ...action.newMembers],
        groups: [action.group, ...state.groups],
      };
    case 'addExpense':
      return { ...state, expenses: [action.expense, ...state.expenses] };
    case 'addSettlements':
      return { ...state, settlements: [...action.settlements, ...state.settlements] };
    case 'confirmSettlement':
      return {
        ...state,
        settlements: state.settlements.map((s) => (s.id === action.id ? { ...s, status: 'confirmed' } : s)),
      };
    case 'declineSettlement':
      return { ...state, settlements: state.settlements.filter((s) => s.id !== action.id) };
    case 'updateProfile':
      return {
        ...state,
        profile: action.profile,
        members: state.members.map((m) => (m.id === state.currentUserId ? { ...m, name: action.profile.name } : m)),
      };
    case 'updatePreferences':
      return { ...state, preferences: action.preferences };
  }
}

const initialState: State = {
  currentUserId: mock.CURRENT_USER_ID,
  members: mock.members,
  groups: mock.groups,
  expenses: mock.expenses,
  settlements: mock.settlements,
  profile: mock.profile,
  preferences: mock.preferences,
};

const AVATAR_COLORS = [
  'bg-orange-100 text-orange-700',
  'bg-cyan-100 text-cyan-700',
  'bg-fuchsia-100 text-fuchsia-700',
  'bg-emerald-100 text-emerald-700',
  'bg-yellow-100 text-yellow-800',
];

const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function useStoreValue() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const memberById = useCallback(
    (id: string): Member => state.members.find((m) => m.id === id) ?? { id, name: 'Unknown', color: 'bg-slate-100 text-slate-600' },
    [state.members],
  );

  const actions = useMemo(
    () => ({
      createGroup(input: { name: string; category: Group['category']; existingMemberIds: string[]; newMemberNames: string[] }) {
        const newMembers: Member[] = input.newMemberNames.map((name, i) => ({
          id: uid('m'),
          name,
          color: AVATAR_COLORS[i % AVATAR_COLORS.length]!,
        }));
        const group: Group = {
          id: uid('g'),
          name: input.name,
          category: input.category,
          memberIds: [state.currentUserId, ...input.existingMemberIds, ...newMembers.map((m) => m.id)],
          createdAt: new Date().toISOString(),
        };
        dispatch({ type: 'addGroup', group, newMembers });
        return group;
      },
      addExpense(input: Omit<Expense, 'id' | 'createdAt'>) {
        const expense: Expense = { ...input, id: uid('e'), createdAt: new Date().toISOString() };
        dispatch({ type: 'addExpense', expense });
        return expense;
      },
      /** The person who owes marks a payment as made; it stays pending until the receiver confirms. */
      markAsPaid(toId: string, parts: { groupId: string; amount: number }[]) {
        const now = new Date().toISOString();
        dispatch({
          type: 'addSettlements',
          settlements: parts.map((p) => ({
            id: uid('s'),
            groupId: p.groupId,
            fromId: state.currentUserId,
            toId,
            amount: p.amount,
            status: 'pending' as const,
            createdAt: now,
          })),
        });
      },
      /** The receiver records money they already got — no confirmation needed from anyone else. */
      markAsReceived(fromId: string, parts: { groupId: string; amount: number }[]) {
        const now = new Date().toISOString();
        dispatch({
          type: 'addSettlements',
          settlements: parts.map((p) => ({
            id: uid('s'),
            groupId: p.groupId,
            fromId,
            toId: state.currentUserId,
            amount: p.amount,
            status: 'confirmed' as const,
            createdAt: now,
          })),
        });
      },
      confirmSettlement: (id: string) => dispatch({ type: 'confirmSettlement', id }),
      declineSettlement: (id: string) => dispatch({ type: 'declineSettlement', id }),
      updateProfile: (profile: Profile) => dispatch({ type: 'updateProfile', profile }),
      updatePreferences: (preferences: Preferences) => dispatch({ type: 'updatePreferences', preferences }),
    }),
    [state.currentUserId],
  );

  return { ...state, memberById, ...actions };
}

type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const store = useStoreValue();
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <AppStoreProvider>');
  return ctx;
}
