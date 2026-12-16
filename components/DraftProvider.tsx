"use client";

import { createContext, useContext, useRef, type ReactNode, type RefObject } from "react";
import type { ClipFile } from "@/lib/store";

type Draft = { id: string; text: string; file: ClipFile | null };

// Keep the handoff in this tab. No draft data in URLs or persistent browser storage.
const DraftContext = createContext<RefObject<Draft | null> | null>(null);

export function DraftProvider({ children }: { children: ReactNode }) {
  const pending = useRef<Draft | null>(null);
  return <DraftContext.Provider value={pending}>{children}</DraftContext.Provider>;
}

export function usePendingDraft() {
  const pending = useContext(DraftContext);
  if (!pending) throw new Error("Missing DraftProvider");
  return pending;
}
