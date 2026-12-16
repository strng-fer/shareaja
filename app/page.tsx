"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { OpenCode } from "@/components/OpenCode";
import { Icon } from "@/components/Icon";
import { usePendingDraft } from "@/components/DraftProvider";
import { readAttachment } from "@/lib/read-attachment";
import type { ClipFile } from "@/lib/store";

export default function Home() {
  const router = useRouter();
  const pending = usePendingDraft();
  const [navigating, startTransition] = useTransition();
  const [text, setText] = useState("");
  const [shared, setShared] = useState(false);
  const [file, setFile] = useState<ClipFile | null>(null);
  const [imageMode, setImageMode] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("text")) {
      const value = params.get("text") ?? "";
      setText(value);
      setShared(Boolean(value));
      history.replaceState(null, "", "/");
    }
  }, []);

  async function attach(image?: File) {
    if (!image || reading) return;
    if (!image.type.startsWith("image/")) {
      setError("Pilih gambar. Untuk jenis file lain, buka editor kosong.");
      return;
    }
    setError("");
    setReading(true);
    try {
      setFile(await readAttachment(image));
      setImageMode(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setReading(false);
    }
  }

  async function paste() {
    try {
      const value = await navigator.clipboard.readText();
      if (!value) {
        setError("Tidak ada teks di clipboard. Pilih Gambar untuk menambahkan foto.");
        return;
      }
      const input = editor.current!;
      const next = text.slice(0, input.selectionStart) + value + text.slice(input.selectionEnd);
      if (next.length > 50000) {
        setError("Teks terlalu panjang. Tempel sebagian saja, maksimal 50.000 karakter.");
        return;
      }
      setText(next);
      setError("");
      input.focus();
    } catch {
      editor.current?.focus();
      setError("Akses clipboard ditolak. Tempel langsung di kolom teks.");
    }
  }

  function start() {
    if (reading || navigating || text.length > 50000) return;
    if (!text && !file) {
      location.assign("/new");
      return;
    }
    const id = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, "0");
    pending.current = { id, text, file };
    startTransition(() => router.push("/" + id));
  }

  return (
    <div className="home">
      <TopBar />
      <main className="hero">
        <div className="intro">
          <h1>Satu clipboard,<br /><em>semua perangkat.</em></h1>
          <p>Bagikan teks dan gambar lewat tautan atau kode QR. Tanpa login.</p>
        </div>

        <section className="composer frame" aria-label="Buat clipboard"
          onDragOver={e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
          onDrop={e => { e.preventDefault(); setDragging(false); void attach(e.dataTransfer.files[0]); }}
          onPaste={e => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              void attach(e.clipboardData.files[0]);
            }
          }}
          onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") start(); }}>
          <div className="composer-body">
            <div className="composer-top">
              <div className="mode-switch" role="group" aria-label="Jenis konten" data-image={imageMode}>
                <button aria-pressed={!imageMode} onClick={() => { setImageMode(false); setError(""); editor.current?.focus(); }}>
                  <Icon name="text" size={16} /> Teks{text && imageMode && <Icon name="check" />}
                </button>
                <button aria-pressed={imageMode} onClick={() => { setImageMode(true); setError(""); }}>
                  <Icon name="image" size={16} /> Gambar{file && <Icon name="check" />}
                </button>
              </div>
              <span className="draft-note"><Icon name="lock" size={14} /> Belum dibagikan</span>
            </div>

            {shared && <div className="import-note">
              <span role="status">Teks siap dibagikan</span>
              <button onClick={() => { setShared(false); setText(""); setError(""); }}>Batalkan</button>
            </div>}
            <textarea className="draft-text" ref={editor} hidden={imageMode} value={text} maxLength={50000}
              aria-label={shared ? "Teks yang diterima" : "Draf teks"}
              onChange={e => { setText(e.target.value); setError(""); }}
              placeholder="Ketik atau tempel teks di sini…" />
            <input ref={picker} hidden type="file" accept="image/*" onChange={e => {
              void attach(e.target.files?.[0]);
              e.target.value = "";
            }} />
            {imageMode && (file ? (
              <div className="image-preview">
                <img src={file.data} alt={file.name} />
                <span className="truncate">{file.name}</span>
                <button aria-label="Hapus gambar" className="subtle-button" onClick={() => { setFile(null); setError(""); }}>
                  <Icon name="close" size={16} />
                </button>
              </div>
            ) : (
              <button className="pick-image" onClick={() => picker.current?.click()}>
                <Icon name="image" size={24} />
                <span>Pilih gambar</span>
                <small><span className="pointer-fine:inline hidden">atau seret ke sini · </span>Maksimal 5 MB</small>
              </button>
            ))}
            {(error || text.length > 50000) && <p role="alert" className="px-5 pb-2 text-sm text-danger">
              {error || "Persingkat teks menjadi maksimal 50.000 karakter."}
            </p>}
            <div className="composer-actions">
              {imageMode ? <span className="file-hint">{file ? "1 gambar" : "Maks. 5 MB"}</span> :
                <button className="paste" onClick={paste}><Icon name="paste" size={16} /> Tempel</button>}
              <span className="count">{text.length.toLocaleString("id-ID")} karakter</span>
              <button className="primary-button" onClick={start} disabled={navigating || reading || text.length > 50000}>
                {navigating ? "Membuka…" : reading ? "Memuat…" : file ? "Bagikan" : "Share your text"}
                <Icon name="arrow" size={16} />
              </button>
            </div>
            {dragging && <div className="drop-overlay">Lepaskan untuk menambahkan gambar</div>}
          </div>
        </section>
        <div className="home-code"><OpenCode /></div>
      </main>
    </div>
  );
}
