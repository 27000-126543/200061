import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Player, User, Announcement } from '../types';

interface GameState {
  user: User | null;
  player: Player | null;
  token: string | null;
  gameTime: number;
  marketPrices: Record<string, number>;
  announcements: Announcement[];
  isAuthenticated: boolean;
  
  setAuth: (user: User, player: Player, token: string) => void;
  setPlayer: (player: Player) => void;
  setGameTime: (time: number) => void;
  setMarketPrices: (prices: Record<string, number>) => void;
  addAnnouncement: (announcement: Announcement) => void;
  clearAnnouncements: () => void;
  logout: () => void;
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      user: null,
      player: null,
      token: null,
      gameTime: 0,
      marketPrices: { energy: 1, metal: 2.5, crystal: 5 },
      announcements: [],
      isAuthenticated: false,

      setAuth: (user, player, token) => {
        set({ user, player, token, isAuthenticated: true });
      },

      setPlayer: (player) => {
        set({ player });
      },

      setGameTime: (time) => {
        set({ gameTime: time });
      },

      setMarketPrices: (prices) => {
        set({ marketPrices: prices });
      },

      addAnnouncement: (announcement) => {
        const current = get().announcements;
        set({ announcements: [announcement, ...current].slice(0, 50) });
      },

      clearAnnouncements: () => {
        set({ announcements: [] });
      },

      logout: () => {
        set({
          user: null,
          player: null,
          token: null,
          isAuthenticated: false,
          announcements: []
        });
      }
    }),
    {
      name: 'space-colony-storage',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated
      })
    }
  )
);
