"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/Icon";

function Guide() {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="subtle-button">
        <Icon name="help" size={16} /> Cara pakai
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45" />
        <Dialog.Content className="guide">
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title className="text-2xl font-semibold tracking-tight">Cara pakai ShareAja</Dialog.Title>
            <Dialog.Close className="subtle-button" aria-label="Tutup"><Icon name="close" size={18} /></Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm text-ink-2">
            Kirim teks atau gambar ke perangkat lain tanpa login.
          </Dialog.Description>
          <ol className="my-6 list-decimal space-y-4 pl-5 text-[15px] leading-relaxed marker:text-ink-2">
            <li>Tulis teks atau pilih gambar, lalu tekan tombol bagikan untuk membuat tautan.</li>
            <li>Tunggu sampai tersimpan. Salin tautan atau buka panel berbagi untuk menampilkan kode QR.</li>
            <li>Buka tautan atau pindai QR di perangkat tujuan. Kamu juga bisa memasukkan kode di akhir tautan lewat beranda.</li>
          </ol>
          <p className="rounded-xl bg-elevated p-4 text-sm leading-relaxed text-ink-2">
            Siapa pun yang punya tautan bisa membuka isinya. Atur PIN di panel Proteksi sebelum mengirim tautan jika perlu.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function TopBar({ id }: { id?: string }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute("content", dark ? "#f5f6f3" : "#07080a"));
    try { localStorage.setItem("theme", next); } catch {}
    setDark(!dark);
  }

  return (
    <header className="site-header">
      <div className="site-width flex min-h-16 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <a href="/" className="flex min-h-11 items-center gap-2 text-lg font-semibold tracking-tight">
            <BrandMark size={28} /> ShareAja
          </a>
          {id && <span className="hidden truncate font-mono text-sm text-ink-2 sm:inline">/{id}</span>}
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3">
          <button type="button" onClick={toggleTheme} className="subtle-button theme-toggle"
            aria-label={dark ? "Aktifkan tema terang" : "Aktifkan tema gelap"}>
            <Icon name={dark ? "sun" : "moon"} size={18} />
          </button>
          {id ? <a href="/new" className="primary-button"><Icon name="new" size={14} /> Baru</a> : <Guide />}
        </div>
      </div>
    </header>
  );
}
