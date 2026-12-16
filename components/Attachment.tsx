"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState } from "react";
import type { ClipFile } from "@/lib/store";
import { Icon } from "@/components/Icon";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-tui border border-line-strong px-3 text-[13px] font-medium hover:border-ink-2 disabled:opacity-60";

async function toPng(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error();
  context.drawImage(image, 0, 0);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error()), "image/png");
  });
}

export function Attachment({ file, onRemove }: { file: ClipFile; onRemove?: () => void }) {
  const [copying, setCopying] = useState(false);
  const [message, setMessage] = useState("");
  const thumbnail = useRef<HTMLImageElement>(null);
  const [failedSource, setFailedSource] = useState("");
  const broken = failedSource === file.data;
  useEffect(() => {
    // A server-rendered image can fail before React attaches onError.
    const img = thumbnail.current;
    if (img?.complete && img.naturalWidth === 0) setFailedSource(file.data);
    setMessage("");
  }, [file.data]);

  if (!file.data.startsWith("data:")) {
    return <p role="alert" className="p-4 text-sm text-danger">Lampiran tidak bisa dibuka.</p>;
  }
  const image = file.type.startsWith("image/") && file.data.startsWith("data:image/");
  const canCopy = /^data:image\/(png|jpeg|webp|gif);/i.test(file.data);
  const gif = file.type === "image/gif";

  async function copyImage() {
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined" || ClipboardItem.supports?.("image/png") === false) {
      setMessage("Browser ini tidak mendukung salin gambar. Gunakan Unduh gambar.");
      return;
    }
    setCopying(true);
    setMessage("");
    try {
      // Pass a promise so write() runs inside the original user gesture on Safari.
      const item = new ClipboardItem({ "image/png": toPng(file.data) });
      await navigator.clipboard.write([item]);
      setMessage("Gambar tersalin");
    } catch (error) {
      setMessage(error instanceof DOMException && error.name === "NotAllowedError"
        ? "Izin clipboard ditolak. Izinkan akses atau unduh gambar."
        : "Gambar gagal disalin. Coba unduh gambar.");
    } finally {
      setCopying(false);
    }
  }

  return (
    <div className="space-y-2 border-t border-line bg-surface px-4 py-3 sm:px-5">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {image && !broken ? (
          <Dialog.Root>
            <Dialog.Trigger className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-tui border border-line-strong hover:border-ink"
              aria-label="Perbesar gambar">
              <img ref={thumbnail} src={file.data} alt="" onError={() => setFailedSource(file.data)} className="h-full w-full object-cover" />
              <span className="absolute right-0 bottom-0 bg-base p-1"><Icon name="external" /></span>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/90" />
              <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50 flex h-dvh flex-col bg-base p-4">
                <div className="flex items-center justify-between gap-4 pb-4">
                  <Dialog.Title className="truncate text-sm">{file.name}</Dialog.Title>
                  <Dialog.Close className={button}>Tutup</Dialog.Close>
                </div>
                <img src={file.data} alt={file.name} className="min-h-0 w-full flex-1 object-contain" />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        ) : <Icon name="file" size={22} />}
        <p className="min-w-0 flex-[1_1_8rem] truncate font-mono text-xs" title={file.name}>{file.name}</p>
        {onRemove && <button onClick={onRemove} aria-label="Hapus lampiran"
          className="min-h-11 px-2 text-[13px] text-danger hover:underline sm:order-last">Hapus</button>}
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {image && canCopy && !broken && (
            <button className={button + " grow"} disabled={copying} onClick={copyImage}>
              <Icon name="copy" />{copying ? "Menyalin…" : "Salin gambar"}
            </button>
          )}
          <a className={button + " grow"} href={file.data} download={file.name}>{image ? "Unduh gambar" : "Unduh lampiran"}</a>
        </div>
      </div>
      {gif && <p className="text-xs text-ink-2">Salin mengambil satu bingkai. Unduh untuk menyimpan animasi.</p>}
      {broken && <p role="alert" className="text-sm text-danger">Gambar gagal dimuat. Coba unduh berkas asli.</p>}
      <p role="status" className="text-sm text-ink-2 empty:hidden">{message}</p>
    </div>
  );
}
