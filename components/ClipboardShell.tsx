"use client";

import * as Accordion from "@radix-ui/react-accordion";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionBar } from "@/components/ActionBar";
import { BrandMark } from "@/components/BrandMark";
import { EditorNotice } from "@/components/EditorNotice";
import { Icon } from "@/components/Icon";
import { SecurityPanel } from "@/components/SecurityPanel";
import { ShareRail } from "@/components/ShareRail";
import { SyncBadge } from "@/components/SyncBadge";
import { useClipboardSync } from "@/hooks/useClipboardSync";
import type { PublicClip } from "@/lib/store";

type Props = { id: string; initial: PublicClip; storage: string; version: string };

export function ClipboardShell({ id, initial, storage, version }: Props) {
  const sync = useClipboardSync(id, initial);
  const [dragging, setDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleFile = useCallback(
    async (file?: File | null) => {
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        sync.setNotice({ kind: "error", message: "Ukuran file maksimal 5MB." });
        return;
      }
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      sync.edit({ file: { name: file.name, type: file.type || "application/octet-stream", data } });
    },
    [sync],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void sync.save();
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        void navigator.clipboard.writeText(sync.text);
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const files = e.clipboardData?.files;
      if (files?.length) {
        e.preventDefault();
        void handleFile(files[0]);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, [handleFile, sync]);

  const lines = sync.text ? sync.text.split("\n").length : 0;
  const empty = sync.text.length === 0 && !sync.file && sync.state !== "locked";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1120px] flex-col border-line pb-[env(safe-area-inset-bottom)] sm:border-x 2xl:max-w-[1280px]">
      <TopBar id={id} />
      <main className="flex flex-1 flex-col border-line lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:divide-x lg:divide-line xl:grid-cols-[minmax(0,8fr)_minmax(0,3fr)]">
        <section aria-label="Editor clipboard" className="flex min-h-[var(--editor-min-h)] flex-1 flex-col border-b border-line lg:border-b-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5 sm:px-5">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
              Editor · {sync.text.length.toLocaleString("id-ID")} karakter · {lines} baris
            </span>
            <SyncBadge state={sync.state} />
          </div>
          <EditorNotice notice={sync.notice} />

          {sync.state === "locked" ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <p className="max-w-[42ch] text-[13px] leading-relaxed text-ink-2">
                Clipboard ini dilindungi PIN. Buka panel Proteksi untuk memasukkan PIN dan melihat isinya.
              </p>
            </div>
          ) : (
            <div
              className="relative flex-1"
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
            >
              <textarea
                ref={textareaRef}
                value={sync.text}
                onChange={(e) => sync.edit({ text: e.target.value })}
                readOnly={sync.readOnly}
                spellCheck={false}
                maxLength={50000}
                aria-label="Isi clipboard"
                placeholder="Ketik, tempel teks, atau jatuhkan file untuk mulai berbagi."
                className="h-full min-h-[var(--editor-min-h)] w-full resize-none bg-surface px-4 py-3.5 font-mono text-[16px] leading-[1.65] text-ink placeholder:text-ink-3 focus:outline-none sm:px-5 sm:py-4 sm:text-[14px]"
              />
              {dragging ? (
                <div className="pointer-events-none absolute inset-2 border border-dashed border-accent" />
              ) : null}
              {empty && sync.state === "loading" ? (
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 top-4 space-y-2 font-mono text-[14px] text-ink-3">
                  <div className="h-3 w-2/3 bg-elevated" />
                  <div className="h-3 w-1/2 bg-elevated" />
                  <div className="h-3 w-3/5 bg-elevated" />
                </div>
              ) : null}
            </div>
          )}

          {sync.file ? (
            <div className="flex items-center gap-3 border-t border-line bg-elevated px-4 py-2.5 sm:px-5">
              {sync.file.type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={sync.file.data} alt="" className="h-9 w-9 border border-line object-cover" />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center border border-line text-ink-2">
                  <Icon name="file" size={14} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-[12px] text-ink">{sync.file.name}</p>
                <a href={sync.file.data} download={sync.file.name} className="font-mono text-[11px] text-ink-2 underline hover:text-ink">
                  Unduh lampiran
                </a>
              </div>
              <button
                type="button"
                onClick={() => sync.edit({ file: null })}
                className="flex h-10 shrink-0 items-center rounded-tui border border-line px-3 font-mono text-[11px] text-danger hover:border-danger sm:h-8 sm:px-2"
                aria-label="Hapus lampiran"
              >
                HAPUS
              </button>
            </div>
          ) : null}

          {empty && sync.state !== "loading" ? (
            <div className="flex flex-col gap-2 border-t border-line px-4 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
              <p className="font-mono text-[12px] leading-relaxed text-ink-3">
                Clipboard /{id} kosong. Ketik, tempel teks, atau jatuhkan file untuk mulai berbagi.
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const pasted = await navigator.clipboard.readText();
                    if (pasted) sync.edit({ text: pasted });
                    else textareaRef.current?.focus();
                  } catch {
                    textareaRef.current?.focus();
                  }
                }}
                className="flex h-10 items-center justify-center rounded-tui border border-line px-3 text-[13px] font-medium text-ink-2 hover:border-line-strong hover:text-ink sm:h-8 sm:px-2 sm:text-[12px]"
              >
                Tempel dari Clipboard
              </button>
            </div>
          ) : null}

          <ActionBar sync={sync} />
        </section>

        <aside aria-label="Panel berbagi" className="hidden flex-col gap-5 overflow-y-auto px-5 py-4 lg:flex">
          <ShareRail sync={sync} idPrefix="rail" />
          <div className="border-t border-line pt-4">
            <SecurityPanel sync={sync} idPrefix="rail" />
          </div>
        </aside>

        <div className="lg:hidden">
          <Accordion.Root type="single" collapsible className="border-b border-line">
            <AccordionItem value="share" title="Bagikan & QR">
              <div className="space-y-5 px-4 pb-4 pt-1">
                <ShareRail sync={sync} idPrefix="mob-share" />
              </div>
            </AccordionItem>
            <AccordionItem value="proteksi" title={`Proteksi (${[sync.burn, sync.readOnly, sync.e2ee].filter(Boolean).length} aktif)`}>
              <div className="px-4 pb-4 pt-1">
                <SecurityPanel sync={sync} idPrefix="mob-sec" />
              </div>
            </AccordionItem>
          </Accordion.Root>
        </div>
      </main>

      <footer className="flex flex-col gap-0.5 border-t border-line px-4 py-2 font-mono text-[11px] text-ink-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:px-5">
        <span>
          ShareAja v{version} · TTL 7 hari · Auto-backup aktif
        </span>
        <span>Storage: {storage}</span>
      </footer>
    </div>
  );
}

function TopBar({ id }: { id: string }) {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const attr = document.documentElement.getAttribute("data-theme");
    setDark(attr !== "light");
  }, []);

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", next === "light" ? "#EFECE4" : "#121211"));
    try {
      localStorage.setItem("theme", next);
    } catch {}
    setDark(!dark);
  }

  return (
    <header className="flex h-[52px] items-center justify-between gap-2 border-b border-line px-3 pt-[env(safe-area-inset-top)] sm:gap-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <BrandMark />
        <a href="/" className="flex h-10 items-center text-[17px] font-bold tracking-[-0.02em] text-ink sm:text-[18px]">
          ShareAja
        </a>
        <span className="hidden font-mono text-[12px] text-ink-3 sm:inline">/{id}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={dark ? "Aktifkan tema terang" : "Aktifkan tema gelap"}
          className="flex h-10 w-10 items-center justify-center rounded-tui border border-line text-ink-2 hover:border-line-strong hover:text-ink sm:h-9 sm:w-9"
        >
          <Icon name="theme" />
        </button>
        <a
          href="/new"
          className="flex h-10 items-center gap-1.5 rounded-tui border border-line px-3 text-[13px] font-medium text-ink hover:border-line-strong sm:h-9"
        >
          <Icon name="new" />
          Baru
        </a>
      </div>
    </header>
  );
}

function AccordionItem({ value, title, children }: { value: string; title: string; children: React.ReactNode }) {
  return (
    <Accordion.Item value={value} className="border-b border-line last:border-b-0">
      <Accordion.Header>
        <Accordion.Trigger className="group flex min-h-[44px] w-full items-center justify-between px-4 py-3 text-left text-[13px] font-medium text-ink">
          {title}
          <span aria-hidden="true" className="font-mono text-[11px] text-ink-3 group-data-[state=open]:hidden">
            [+]
          </span>
          <span aria-hidden="true" className="hidden font-mono text-[11px] text-ink-3 group-data-[state=open]:inline">
            [-]
          </span>
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Content>{children}</Accordion.Content>
    </Accordion.Item>
  );
}
