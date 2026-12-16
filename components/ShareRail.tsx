"use client";

import { useState } from "react";
import { OpenCode } from "@/components/OpenCode";
import { Icon } from "@/components/Icon";
import { QrFrame } from "@/components/QrFrame";
import type { useClipboardSync } from "@/hooks/useClipboardSync";

type Sync = ReturnType<typeof useClipboardSync>;

export function CopyLink({ sync, compact = false }: { sync: Sync; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const pending = sync.dirty || ["saving", "unsaved", "error", "loading"].includes(sync.state);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(sync.shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      sync.setNotice({ kind: "error", message: "Salin gagal. Salin tautan dari bilah alamat browser." });
    }
  }

  return (
    <button type="button" onClick={copyUrl} disabled={pending || !sync.shareUrl}
      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 text-left shadow-[var(--shadow)] transition-colors hover:border-line-strong hover:bg-elevated/60 disabled:opacity-60">
      <span className="truncate font-mono text-xs text-ink-2">{sync.shareUrl.split("#")[0].replace(/^https?:\/\//, "")}</span>
      <span aria-live="polite" className={`flex shrink-0 items-center gap-1.5 text-[13px] font-medium ${copied ? "text-ok" : "text-ink"}`}>
        <Icon name={copied ? "check" : "copy"} size={14} />
        {pending ? "Belum tersimpan" : copied ? "Tersalin" : compact ? "Salin tautan" : "Salin"}
      </span>
    </button>
  );
}

export function ShareRail({ sync, idPrefix = "share" }: { sync: Sync; idPrefix?: string }) {
  const { shareUrl } = sync;
  return (
    <>
      <section aria-labelledby={`${idPrefix}-tautan`}>
        <h2 id={`${idPrefix}-tautan`} className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
          Tautan
        </h2>
        <CopyLink sync={sync} />
        <div className="mt-3"><OpenCode /></div>
      </section>

      <section aria-labelledby={`${idPrefix}-qr`}>
        <h2 id={`${idPrefix}-qr`} className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
          Pindai QR HP
        </h2>
        {shareUrl ? <QrFrame key={shareUrl} value={shareUrl} /> : <div className="mx-auto aspect-square w-full max-w-[164px] rounded-xl border border-line bg-elevated" />}
      </section>
    </>
  );
}
