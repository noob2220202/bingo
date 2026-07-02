import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserPublic, Transaction } from '@/types/types';

interface UserState {
  user: UserPublic | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  transactions: Transaction[];
  
  // Actions
  setUser: (user: UserPublic | null) => void;
  updateBalance: (balance: number) => void;
  setTransactions: (transactions: Transaction[]) => void;
  addTransaction: (transaction: Transaction) => void;
  login: (id: string, password: string) => Promise<boolean>;
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  fetchUser: () => Promise<void>;
  fetchTransactions: () => Promise<void>;
}

interface RegisterData {
  id: string;
  password: string;
  nickname: string;
  email: string;
  phone: string;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  referralCode?: string;
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      user: null,
      isLoggedIn: false,
      isLoading: false,
      transactions: [],

      setUser: (user) => set({ 
        user, 
        isLoggedIn: !!user 
      }),

      updateBalance: (balance) => set((state) => ({
        user: state.user ? { ...state.user, balance } : null
      })),

      setTransactions: (transactions) => set({ transactions }),

      addTransaction: (transaction) => set((state) => ({
        transactions: [transaction, ...state.transactions]
      })),

      login: async (id, password) => {
        set({ isLoading: true });
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, password }),
          });
          
          const data = await res.json();
          
          if (data.success && data.user) {
            set({ 
              user: data.user, 
              isLoggedIn: true,
              isLoading: false 
            });
            return true;
          }
          
          set({ isLoading: false });
          return false;
        } catch (error) {
          console.error('Login error:', error);
          set({ isLoading: false });
          return false;
        }
      },

      register: async (data) => {
        set({ isLoading: true });
        try {
          const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          });
          
          const result = await res.json();
          set({ isLoading: false });
          
          return {
            success: result.success,
            error: result.error
          };
        } catch (error) {
          console.error('Register error:', error);
          set({ isLoading: false });
          return { success: false, error: '회원가입에 실패했습니다.' };
        }
      },

      logout: async () => {
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
        } catch (error) {
          console.error('Logout error:', error);
        }
        set({ 
          user: null, 
          isLoggedIn: false,
          transactions: []
        });
      },

      fetchUser: async () => {
        try {
          const res = await fetch('/api/auth/me');
          const data = await res.json();
          
          if (data.success && data.user) {
            set({ 
              user: data.user, 
              isLoggedIn: true 
            });
          } else {
            set({ 
              user: null, 
              isLoggedIn: false 
            });
          }
        } catch (error) {
          console.error('Fetch user error:', error);
          set({ 
            user: null, 
            isLoggedIn: false 
          });
        }
      },

      fetchTransactions: async () => {
        try {
          const res = await fetch('/api/wallet/transactions');
          const data = await res.json();
          
          if (data.success) {
            set({ transactions: data.data || [] });
          }
        } catch (error) {
          console.error('Fetch transactions error:', error);
        }
      },
    }),
    {
      name: 'bingo-user-store',
      partialize: (state) => ({ 
        user: state.user,
        isLoggedIn: state.isLoggedIn 
      }),
    }
  )
);
