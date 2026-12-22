import { create } from "zustand";
import { buildDb } from "@/data";
import type { Db } from "@/domain/db";
import type { Role } from "@/domain/schemas";
import { DEMO_NOW } from "@/lib/clock";
import type { SimState } from "@/domain/sim";

export const STORAGE_KEY = "aegis-demo";
export const STORAGE_VERSION = 3;

export interface Session {
  userId: string;
  role: Role;
  tenantId: string | null;
  /** Set while a platform admin is inside a time-boxed, read-only support session. */
  supportSessionId: string | null;
  /** The admin's own identity, kept so exiting a support session restores it. */
  adminUserId: string | null;
}

export interface Toast {
  id: number;
  title: string;
  kind: "success" | "error" | "info";
}

export type Theme = "dark" | "light";

export interface PlatformSettings { requireMfa: boolean; maxSupportMinutes: 15 | 30 | 60; sessionTimeoutMin: number; reasonRequired: boolean }
export const DEFAULT_PLATFORM: PlatformSettings = { requireMfa: true, maxSupportMinutes: 60, sessionTimeoutMin: 30, reasonRequired: true };

export interface AppState {
  db: Db;
  /** Bumped on every mutation so service hooks refetch. */
  dbVersion: number;
  clock: string;
  session: Session | null;
  pendingMfaUserId: string | null;
  theme: Theme;
  hydrated: boolean;
  toasts: Toast[];
  sim: SimState | null;
  guided: { active: boolean; step: number };
  paletteOpen: boolean;
  platform: PlatformSettings;

  bump: () => void;
  setSession: (s: Session | null) => void;
  setPendingMfa: (id: string | null) => void;
  setTheme: (t: Theme) => void;
  tick: () => void;
  pushToast: (title: string, kind?: Toast["kind"]) => void;
  dismissToast: (id: number) => void;
  setSim: (s: SimState | null) => void;
  setGuided: (g: { active: boolean; step: number }) => void;
  setPalette: (open: boolean) => void;
  setPlatform: (p: Partial<PlatformSettings>) => void;
  resetAll: () => void;
  hydrate: () => void;
}

let toastSeq = 0;

export const useApp = create<AppState>((set, get) => ({
  db: buildDb(),
  dbVersion: 0,
  clock: DEMO_NOW,
  session: null,
  pendingMfaUserId: null,
  theme: "dark",
  hydrated: false,
  toasts: [],
  sim: null,
  guided: { active: false, step: 0 },
  paletteOpen: false,
  platform: DEFAULT_PLATFORM,

  bump: () => set((s) => ({ dbVersion: s.dbVersion + 1 })),
  setSession: (session) => set({ session }),
  setPendingMfa: (pendingMfaUserId) => set({ pendingMfaUserId }),
  setTheme: (theme) => set({ theme }),
  tick: () => set((s) => ({ clock: new Date(Date.parse(s.clock) + 1000).toISOString() })),
  pushToast: (title, kind = "success") => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, title, kind }].slice(-4) }));
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setSim: (sim) => set({ sim }),
  setGuided: (guided) => set({ guided }),
  setPalette: (paletteOpen) => set({ paletteOpen }),
  setPlatform: (p) => set((s) => ({ platform: { ...s.platform, ...p } })),

  /** Full reset: dataset, clock, simulation and session return to a clean state. Theme is kept. */
  resetAll: () => {
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
    set((s) => ({ db: buildDb(), dbVersion: s.dbVersion + 1, clock: DEMO_NOW, platform: DEFAULT_PLATFORM, session: null, pendingMfaUserId: null, sim: null, guided: { active: false, step: 0 }, toasts: [] }));
  },

  /** Reads persisted state if the version matches. Any problem falls back silently to a clean seed. */
  hydrate: () => {
    if (get().hydrated) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { v: number; db: Db; clock: string; session: Session | null; theme: Theme; sim: SimState | null; platform?: PlatformSettings };
        if (parsed.v === STORAGE_VERSION && parsed.db && Array.isArray(parsed.db.tenants)) {
          set({ db: parsed.db, clock: parsed.clock, session: parsed.session, theme: parsed.theme, sim: parsed.sim, platform: parsed.platform ?? DEFAULT_PLATFORM, dbVersion: get().dbVersion + 1 });
        } else {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch {
      try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
    }
    set({ hydrated: true });
  },
}));

export function persistNow(): void {
  try {
    const s = useApp.getState();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: STORAGE_VERSION, db: s.db, clock: s.clock, session: s.session, theme: s.theme, sim: s.sim, platform: s.platform }));
  } catch {
    /* quota or privacy mode: keep working in memory */
  }
}
