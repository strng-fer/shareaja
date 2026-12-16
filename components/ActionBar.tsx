"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import type { useClipboardSync } from "@/hooks/useClipboardSync";

type Sync = ReturnType<typeof useClipboardSync>;

const btn = "flex h-10 items-center justify-center gap-1.5 rounded-tui border border-line px-3 text-[13px] font-medium text-ink transition-colors duration-100 hover:border-line-strong disabled:opacity-40 sm:h-9";
const accentBtn = "flex h-10 items-center justify-center gap-1.5 rounded-tui border border-accent bg-accent px-3 text-[13px] font-medium text-accent-ink transition-colors duration-100 disabled:opacity-40 sm:h-9";

export function ActionBar({ sync, onUpload }: { sync: Sync; onUpload: (file?: File) => void }) {
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const busy = sync.state === "saving" || sync.state === "loading" || sync.state === "locked";

  useEffect(() => {
    if (!confirmClear) return;
    confirmTimer.current = setTimeout(() => setConfirmClear(false), 3000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmClear(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      if (confirmTimer.current) clearTimeout(confirmTimer.current);
      window.removeEventListener("keydown", onKey);
    };
  }, [confirmClear]);

  async function copy() {
    if (!sync.text || sync.hidden) return;
    try {
      await navigator.clipboard.writeText(sync.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      sync.setNotice({ kind: "error", message: "Salin otomatis gagal. Pilih dan salin teks secara manual." });
    }
  }

  if (!sync.canEdit) {
    if (!sync.text || sync.hidden) return null;
    return (
      <div className="border-t border-line px-4 py-3">
        <button type="button" className={accentBtn} onClick={copy}>
          <Icon name={copied ? "check" : "copy"} />{copied ? "Tersalin" : "Salin Teks"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 sm:px-5">
      {sync.dirty ? (
        <button type="button" onClick={() => void sync.save()} disabled={busy} className={`${accentBtn} w-full sm:w-auto`}>
          Simpan
        </button>
      ) : (
        <button type="button" onClick={copy} disabled={busy || !sync.text} className={`${accentBtn} w-full sm:w-auto`}>
          <Icon name={copied ? "check" : "copy"} />
          {copied ? "Tersalin" : "Salin Teks"}
        </button>
      )}
      <div className="flex w-full items-center gap-2 sm:w-auto">
        {sync.dirty ? (
          <button type="button" onClick={copy} disabled={busy || !sync.text} className={`${btn} flex-1 sm:flex-none`}>
            <Icon name="copy" />
            Salin
          </button>
        ) : (
          <button type="button" onClick={() => void sync.save()} disabled={busy} className={`${btn} flex-1 sm:flex-none`}>
            Simpan
          </button>
        )}

        <button type="button" onClick={() => fileRef.current?.click()} className={`${btn} flex-1 sm:flex-none`}>
          <Icon name="file" />
          File
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            onUpload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => { if (!sync.dirty || confirm("Buang perubahan yang belum disimpan?")) void sync.load(false, true); }}
          disabled={busy}
          aria-label="Muat ulang dari server"
          className={`${btn} flex-1 sm:flex-none`}
        >
          <Icon name="refresh" />
          <span aria-hidden="true" className="hidden xs:inline">Muat Ulang</span>
          <span aria-hidden="true" className="xs:hidden">Muat</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          if (!confirmClear) {
            setConfirmClear(true);
            return;
          }
          setConfirmClear(false);
          sync.clear();
        }}
        className={`mt-1 flex h-10 w-full items-center justify-center rounded-tui border px-3 text-[13px] font-medium transition-colors duration-100 sm:ml-auto sm:mt-0 sm:h-9 sm:w-auto ${
          confirmClear ? "border-danger bg-danger text-accent-ink" : "border-line text-danger hover:border-danger"
        }`}
      >
        {confirmClear ? "Konfirmasi Hapus?" : "Kosongkan"}
      </button>
    </div>
  );
}
