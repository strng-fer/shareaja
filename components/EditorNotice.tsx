"use client";

import type { Notice } from "@/hooks/useClipboardSync";

export function EditorNotice({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  const danger = notice.kind === "error";
  return (
    <div
      role={danger ? "alert" : "status"}
      className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-5"
      style={{
        borderColor: danger ? "var(--state-danger)" : "var(--border-subtle)",
        background: danger ? "color-mix(in srgb, var(--state-danger) 10%, var(--bg-surface))" : "var(--bg-elevated)",
      }}
    >
      <p className="font-mono text-[12px] leading-relaxed" style={{ color: danger ? "var(--state-danger)" : "var(--text-secondary)" }}>
        {danger ? "[!] " : "[i] "}
        {notice.message}
      </p>
      {notice.action ? (
        <button
          type="button"
          onClick={notice.action.run}
          className="rounded-tui border border-line-strong px-2 py-1 text-[12px] font-medium text-ink hover:bg-surface"
        >
          {notice.action.label}
        </button>
      ) : null}
    </div>
  );
}
