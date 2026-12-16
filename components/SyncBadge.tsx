import type { SyncState } from "@/hooks/useClipboardSync";

const LABEL: Record<SyncState, { mark: string; text: string; color: string }> = {
  loading: { mark: "·", text: "LOADING", color: "var(--text-secondary)" },
  synced: { mark: "■", text: "SYNCED", color: "var(--state-ok)" },
  unsaved: { mark: "▪", text: "UNSAVED", color: "var(--accent-primary)" },
  saving: { mark: "·", text: "SAVING", color: "var(--text-secondary)" },
  error: { mark: "!", text: "ERROR", color: "var(--state-danger)" },
  burned: { mark: "×", text: "SEKALI BACA", color: "var(--text-primary)" },
  sent: { mark: "✓", text: "SIAP DIBACA", color: "var(--text-primary)" },
  encrypted: { mark: "!", text: "TERENKRIPSI", color: "var(--state-danger)" },
  locked: { mark: "▪", text: "LOCKED", color: "var(--accent-primary)" },
};

export function SyncBadge({ state }: { state: SyncState }) {
  const view = LABEL[state];
  return (
    <span
      aria-live="polite"
      className="font-mono text-[12px] leading-none tracking-[0.04em] whitespace-nowrap"
      style={{ color: view.color }}
    >
      [{view.mark} {view.text}]
    </span>
  );
}
