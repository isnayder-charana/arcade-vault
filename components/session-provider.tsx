"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

export interface SessionUser {
  name: string;
}

export interface SavedScore {
  game: string;
  score: number;
  name: string;
  at: number;
}

interface SessionContextValue {
  user: SessionUser | null;
  scores: SavedScore[];
  login(user: SessionUser | null): void;
  signOut(): void;
  saveScore(entry: Omit<SavedScore, "at">): void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

// In-memory mock session: survives client navigation, lost on reload.
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [scores, setScores] = useState<SavedScore[]>([]);

  const login = useCallback((next: SessionUser | null) => setUser(next), []);
  const signOut = useCallback(() => setUser(null), []);
  const saveScore = useCallback((entry: Omit<SavedScore, "at">) => {
    setScores((prev) => [...prev, { ...entry, at: Date.now() }]);
  }, []);

  const value = useMemo(
    () => ({ user, scores, login, signOut, saveScore }),
    [user, scores, login, signOut, saveScore],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within a SessionProvider");
  return ctx;
}
