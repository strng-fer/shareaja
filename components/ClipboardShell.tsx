"use client";

import * as Accordion from "@radix-ui/react-accordion";
import { useCallback, useEffect, useRef, useState } from "react";
import { readAttachment } from "@/lib/read-attachment";
import { ActionBar } from "@/components/ActionBar";
import { TopBar } from "@/components/TopBar";
import { EditorNotice } from "@/components/EditorNotice";
import { Attachment } from "@/components/Attachment";
import { Icon } from "@/components/Icon";
import { SecurityPanel } from "@/components/SecurityPanel";
import { CopyLink, ShareRail } from "@/components/ShareRail";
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
      if (!file || !sync.canEdit) return;
      try {
        sync.edit({ file: await readAttachment(file) });
      } catch (err) {
        sync.setNotice({ kind: "error", message: (err as Error).message });
      }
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
        if (sync.text && !sync.hidden) {
          void navigator.clipboard?.writeText(sync.text).catch(() =>
            sync.setNotice({ kind: "error", message: "Salin gagal. Pilih dan salin teks secara manual." }));
        }
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const files = e.clipboardData?.files;
      if (sync.canEdit && files?.length) {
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
  const empty = sync.text.length === 0 && !sync.file && sync.canEdit;
  const shareable = sync.state !== "burned" && !sync.hidden;

  return (
    <div className="workspace">
      <TopBar id={id} />
      <main className="site-width workspace-grid">
        <section aria-label="Editor clipboard" className="editor-panel frame">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-4 sm:px-5">
            <span className="font-mono text-xs text-ink-2">
              {sync.text.length.toLocaleString("id-ID")} karakter · {lines} baris
            </span>
            <SyncBadge state={sync.state} />
          </div>
          {shareable && <div className="px-4 pb-3 lg:hidden"><CopyLink sync={sync} compact /></div>}
          <EditorNotice notice={sync.notice} />
          {sync.backupFailed && <p role="alert" className="px-4 py-2 text-sm text-danger">
            Cadangan lokal tidak tersedia. Salin atau unduh isi sebelum menutup tab.
          </p>}

          {sync.hidden ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <p className="max-w-[42ch] text-[13px] leading-relaxed text-ink-2">
                {sync.state === "locked" ? "Buka panel Proteksi dan masukkan PIN untuk melihat isi." : "Isi terenkripsi."}
              </p>
            </div>
          ) : (
            <div
              className="editor-area relative flex-1"
              onDragOver={(e) => {
                e.preventDefault();
                if (sync.canEdit) setDragging(true);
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
                readOnly={!sync.canEdit}
                spellCheck={false}
                maxLength={50000}
                aria-label="Isi clipboard"
                placeholder="Ketik, tempel teks, atau jatuhkan file untuk mulai berbagi."
                className="h-full min-h-[var(--editor-min-h)] w-full resize-none bg-surface px-4 py-3.5 font-mono text-[16px] leading-[1.65] text-ink placeholder:text-ink-3 focus:outline-none sm:px-5 sm:py-4 sm:text-[14px]"
              />
              {dragging ? (
                <div className="drop-overlay">Lepaskan file untuk melampirkan</div>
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

          {sync.file && !sync.hidden && (
            <Attachment file={sync.file} onRemove={sync.canEdit ? () => sync.edit({ file: null }) : undefined} />
          )}

          {empty && sync.state !== "loading" ? (
            <div className="flex flex-col gap-2 border-t border-line px-4 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
              <p className="font-mono text-[12px] leading-relaxed text-ink-3">
                Perubahan akan tersimpan otomatis.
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
                className="subtle-button"
              >
                Tempel dari Clipboard
              </button>
            </div>
          ) : null}

          <ActionBar sync={sync} onUpload={handleFile} />
        </section>

        <aside aria-label="Panel berbagi" className="editor-sidebar hidden flex-col gap-5 px-5 py-5 lg:flex">
          {shareable && <ShareRail sync={sync} idPrefix="rail" />}
          {(sync.canEdit || sync.state === "locked") && (
            <div className={shareable ? "border-t border-line pt-4" : ""}>
              <SecurityPanel sync={sync} idPrefix="rail" />
            </div>
          )}
          {sync.state === "burned" && <p className="text-sm text-ink-2">Isi sudah dihapus dari server.</p>}
          {sync.readOnly && !sync.canEdit && !sync.hidden && <p className="text-sm text-ink-2">Clipboard ini hanya bisa dibaca.</p>}
        </aside>

        <div className="editor-mobile lg:hidden">
          <Accordion.Root type="single" collapsible>
            {shareable && <AccordionItem value="share" title="Bagikan & QR">
              <div className="space-y-5 px-4 pb-4 pt-1">
                <ShareRail sync={sync} idPrefix="mob-share" />
              </div>
            </AccordionItem>}
            {(sync.canEdit || sync.state === "locked") && <AccordionItem value="proteksi" title={`Proteksi (${[sync.burn, sync.readOnly, sync.e2ee].filter(Boolean).length} aktif)`}>
              <div className="px-4 pb-4 pt-1">
                <SecurityPanel sync={sync} idPrefix="mob-sec" />
              </div>
            </AccordionItem>}
          </Accordion.Root>
        </div>
      </main>

      <footer className="site-width flex flex-wrap items-center justify-between gap-2 py-5 font-mono text-xs text-ink-3">
        <span>
          ShareAja v{version} · TTL 7 hari
        </span>
        <span>Storage: {storage}</span>
      </footer>
    </div>
  );
}

function AccordionItem({ value, title, children }: { value: string; title: string; children: React.ReactNode }) {
  return (
    <Accordion.Item value={value} className="border-b border-line last:border-b-0">
      <Accordion.Header>
        <Accordion.Trigger className="group flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left text-[14px] font-medium text-ink transition-colors hover:bg-elevated/50">
          {title}
          <span aria-hidden="true" className="text-ink-2 transition-transform duration-200 group-data-[state=open]:rotate-180">
            <Icon name="chevron" size={16} />
          </span>
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Content>{children}</Accordion.Content>
    </Accordion.Item>
  );
}
