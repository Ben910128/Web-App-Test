import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthState {
  employeeId: string;
  token: string;
  setAuth: (employeeId: string, token: string) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      employeeId: "",
      token: "",
      setAuth: (employeeId, token) => set({ employeeId, token }),
      clearAuth: () => set({ employeeId: "", token: "" }),
    }),
    { name: "ai-camp-auth" }
  )
);
