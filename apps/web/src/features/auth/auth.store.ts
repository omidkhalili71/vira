import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthUser {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
}

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  setUser: (user: AuthUser) => void;
  setAuth: (accessToken: string, user: AuthUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      setUser: (user) => {
        set({ user });
      },

      setAuth: (accessToken, user) => {
        set({ accessToken, user });
      },

      logout: () => {
        set({
          accessToken: null,
          user: null,
        });
      },
    }),
    {
      name: "messenger-auth",
    },
  ),
);
