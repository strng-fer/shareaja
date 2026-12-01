"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { QrFrame } from "@/components/QrFrame";
import type { useClipboardSync } from "@/hooks/useClipboardSync";

type Sync = ReturnType<typeof useClipboardSync>;

export function ShareRail({ sync, idPrefix = "share" }: { sync: Sync; idPrefix?: string }) {
  const [copied, setCopied] = useState(false);
  const [slug, setSlug] = useState("");
  const [slugError, setSlugError] = useState("");
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => setShareUrl(window.location.href), []);

  async function copyUrl() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function go(event: React.FormEvent) {
    event.preventDefault();
    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(slug) || slug === "new" || slug === "api") {
      setSlugError("3–32 karakter: huruf, angka, - atau _");
      return;
    }
    setSlugError("");
    window.location.href = `/${slug}${window.location.hash}`;
  }

  return (
    <>
      <section aria-labelledby={`${idPrefix}-tautan`}>
        <h2 id={`${idPrefix}-tautan`} className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
          Tautan
        </h2>
        <button
          type="button"
          onClick={copyUrl}
          className="flex w-full items-center justify-between gap-2 rounded-tui border border-line bg-surface px-3 py-2.5 text-left transition-colors duration-100 hover:border-line-strong"
        >
          <span className="truncate font-mono text-[12px] text-ink">
            <span className="text-ink-3">{shareUrl.replace(/^https?:\/\//, "").replace(/\/[^/]*$/, "/")}</span>
            {sync.id}
          </span>
          <span aria-live="polite" className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-ink-2">
            <Icon name={copied ? "check" : "copy"} />
            {copied ? "TERSALIN" : "SALIN"}
          </span>
        </button>

        <form onSubmit={go} className="mt-2">
          <span className="mb-1 block font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">Custom link</span>
          <div className="flex">
            <span className="flex items-center border border-r-0 border-line bg-elevated px-2 font-mono text-[16px] text-ink-3 sm:text-[11px]">
              /
            </span>
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value.trim())}
              placeholder="catatan-rapat"
              aria-label="Slug custom"
              aria-invalid={Boolean(slugError)}
              className="min-w-0 flex-1 rounded-none border border-line bg-surface px-2 py-2 font-mono text-[16px] text-ink placeholder:text-ink-3 sm:text-[12px]"
            />
            <button
              type="submit"
              className="rounded-tui border border-line border-l-0 bg-elevated px-3 font-mono text-[11px] text-ink-2 hover:text-ink"
            >
              BUKA
            </button>
          </div>
          {slugError ? (
            <p role="alert" className="mt-1 font-mono text-[11px] text-danger">
              [!] {slugError}
            </p>
          ) : null}
        </form>
      </section>

      <section aria-labelledby={`${idPrefix}-qr`}>
        <h2 id={`${idPrefix}-qr`} className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
          Pindai QR HP
        </h2>
        {shareUrl ? <QrFrame value={shareUrl} /> : <div className="mx-auto aspect-square w-full max-w-[144px] bg-[var(--qr-light)]" />}
      </section>
    </>
  );
}
