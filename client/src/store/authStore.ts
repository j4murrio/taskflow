import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      initialized: false,

      setAuth: (user, accessToken) => set({ user, accessToken, isAuthenticated: true, initialized: true }),

      setAccessToken: (accessToken) => set({ accessToken }),

      setUser: (user) => set({ user }),

      setInitialized: () => set({ initialized: true }),

      logout: () => set({ user: null, accessToken: null, isAuthenticated: false, initialized: true }),
    }),
    {
      name: 'taskflow-auth',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
);
