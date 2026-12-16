"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Switch from "@radix-ui/react-switch";
import { useEffect, useState } from "react";
import type { useClipboardSync } from "@/hooks/useClipboardSync";

type Sync = ReturnType<typeof useClipboardSync>;

const rowClass =
  "flex min-h-[44px] w-full items-center justify-between gap-3 rounded-tui border border-line bg-surface px-3 py-2.5 text-left transition-colors duration-100 hover:border-line-strong sm:min-h-0";

export function SecurityPanel({ sync, idPrefix = "sec" }: { sync: Sync; idPrefix?: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const activeCount = [sync.burn, sync.readOnly, sync.e2ee].filter(Boolean).length;

  useEffect(() => {
    if (sync.state === "locked" && (idPrefix === "mob-sec" || matchMedia("(min-width: 64rem)").matches)) setOpen(true);
  }, [sync.state, idPrefix]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!/^\d{4,6}$/.test(draft)) {
      setError("PIN harus 4–6 digit angka.");
      return;
    }
    setError("");
    const ok = await sync.unlock(draft);
    if (ok) setOpen(false);
    else setError("PIN salah. Coba lagi.");
  }

  return (
    <section aria-labelledby={`${idPrefix}-proteksi`}>
      <div className="mb-2 flex items-baseline justify-between">
        <h2
          id={`${idPrefix}-proteksi`}
          className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2"
        >
          Proteksi
        </h2>
        <span className="font-mono text-[11px] text-ink-3">{activeCount} aktif</span>
      </div>

      {sync.canEdit && (
        <>
          <div className="space-y-2">
            <Toggle
              id={`${idPrefix}-burn`}
              label="1x Baca"
              hint="Musnah setelah dibuka sekali"
              checked={sync.burn}
              onChange={(v) => sync.edit({ burn: v })}
            />
            <Toggle
              id={`${idPrefix}-readonly`}
              label="Read-Only"
              hint="Terkunci untuk pengunjung tanpa PIN"
              checked={sync.readOnly}
              onChange={(v) => sync.edit({ readOnly: v })}
            />
            <Toggle
              id={`${idPrefix}-e2ee`}
              label="Enkripsi E2EE"
              hint="Kunci hanya ada di hash tautan"
              checked={sync.e2ee}
              onChange={(v) => sync.setE2ee(v)}
            />
          </div>

          <form
            className="mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              void sync.save();
            }}
          >
            <label className="block" htmlFor={`${idPrefix}-pin`}>
              <span className="mb-1 block font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">PIN (4–6 digit)</span>
              <input
                id={`${idPrefix}-pin`}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={sync.pin}
                onChange={(e) => sync.setPin(e.target.value.replace(/\D/g, ""))}
                placeholder="····"
                className="w-full rounded-tui border border-line bg-surface px-3 py-2 font-mono text-[16px] tracking-[0.3em] text-ink placeholder:text-ink-3 focus:border-line-strong sm:text-[13px]"
              />
            </label>
            <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-ink-3">
              PIN disimpan sebagai hash SHA-256. Isi 4–6 digit lalu Simpan.
            </p>
          </form>
        </>
      )}

      {sync.state === "locked" ? (
        <button type="button" onClick={() => setOpen(true)} className={`${rowClass} mt-3 justify-center`}>
          <span className="text-[13px] font-medium">Buka Clipboard</span>
        </button>
      ) : null}

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(360px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-tui border border-line-strong bg-surface p-5">
            <Dialog.Title className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
              Clipboard Terkunci
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-[13px] leading-relaxed text-ink">
              Masukkan 4–6 digit PIN untuk membuka isi teks.
            </Dialog.Description>
            <form onSubmit={submit} className="mt-4">
              <input
                autoFocus
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={draft}
                onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
                placeholder="····"
                aria-label="PIN"
                className="w-full rounded-tui border border-line bg-elevated px-3 py-2.5 font-mono text-[16px] tracking-[0.4em] text-ink placeholder:text-ink-3"
              />
              {error ? (
                <p role="alert" className="mt-2 font-mono text-[12px] text-danger">
                  [!] {error}
                </p>
              ) : null}
              <div className="mt-4 flex gap-2">
                <button
                  type="submit"
                  className="h-10 flex-1 rounded-tui border border-accent bg-accent px-3 text-[13px] font-medium text-accent-ink"
                >
                  Buka Clipboard
                </button>
                <Dialog.Close asChild>
                  <button type="button" className="h-10 flex-1 rounded-tui border border-line px-3 text-[13px] text-ink-2">
                    Batal
                  </button>
                </Dialog.Close>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label htmlFor={id} className={`${rowClass} cursor-pointer`}>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        <span className="block font-mono text-[11px] text-ink-3">{hint}</span>
      </span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-[11px] text-ink-2">{checked ? "[ON]" : "[OFF]"}</span>
        <Switch.Root
          id={id}
          checked={checked}
          onCheckedChange={onChange}
          className="relative h-[24px] w-[44px] shrink-0 rounded-tui border border-line-strong bg-base data-[state=checked]:border-accent data-[state=checked]:bg-accent sm:h-[20px] sm:w-[36px]"
        >
          <Switch.Thumb className="block h-[18px] w-[18px] translate-x-[2px] bg-ink-2 transition-transform duration-100 data-[state=checked]:translate-x-[22px] data-[state=checked]:bg-accent-ink sm:h-[14px] sm:w-[14px] sm:data-[state=checked]:translate-x-[18px]" />
        </Switch.Root>
      </span>
    </label>
  );
}
