import { create } from "zustand";

interface AuthState {
  token: string | null;
  role: string | null;
  initialized: boolean | null;
  setToken: (t: string, role: string) => void;
  logout: () => void;
  setInitialized: (v: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem("access_token"),
  role: localStorage.getItem("role"),
  initialized: null,
  setToken: (t, role) => {
    localStorage.setItem("access_token", t);
    localStorage.setItem("role", role);
    set({ token: t, role });
  },
  logout: () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("role");
    set({ token: null, role: null });
  },
  setInitialized: (v) => set({ initialized: v }),
}));
