"use client";

import { useEffect, useState } from "react";
import { TopBar } from "@/components/TopBar";
import { OpenCode } from "@/components/OpenCode";
import { Icon } from "@/components/Icon";

export default function Home() {
  const [shared, setShared] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("text")) {
      setShared(params.get("text") ?? "");
      history.replaceState(null, "", "/");
    }
  }, []);

  function start(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!shared) return;
    event.preventDefault();
    if (shared.length > 50000) return;
    const id = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, "0");
    try {
      sessionStorage.setItem("shareaja:import:" + id, shared);
    } catch {
      setFailed(true);
      return;
    }
    setShared("");
    location.assign("/" + id);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1120px] flex-col border-line sm:border-x 2xl:max-w-[1280px]">
      <TopBar />
      <main className="mx-auto flex w-full max-w-[740px] flex-1 flex-col justify-center px-6 py-10 sm:px-10 sm:py-16">
        <h1 className="text-balance text-[clamp(2rem,6.2vw,4rem)] leading-[1.08] font-bold tracking-[-0.052em] text-ink">
          Bagikan teks dan gambar antarperangkat<span aria-hidden="true" className="ml-1 inline-block h-[0.85em] w-[0.085em] translate-y-[0.08em] bg-accent" />
        </h1>
        <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-ink-2 sm:text-lg">
          Tempel teks atau gambar di editor, lalu kirim tautannya atau pindai kode QR. Tanpa login.
        </p>
        {shared && (
          <div className="mt-6 max-w-md border border-line-strong bg-surface p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p role="status">Teks siap dibagikan</p>
              <button onClick={() => { setShared(""); setFailed(false); }} className="min-h-11 underline">Batalkan</button>
            </div>
            <textarea readOnly aria-label="Teks yang diterima" value={shared} onFocus={e => e.target.select()}
              className="h-24 w-full resize-y bg-base p-2 text-base" />
            {failed && <p role="alert">Penyimpanan tab tidak tersedia. Salin teks di atas lalu tempel di editor.</p>}
            {shared.length > 50000 && <p role="alert">Teks melebihi 50.000 karakter. Salin sebagian lalu tempel di editor.</p>}
          </div>
        )}
        <a href="/new" onClick={failed || shared.length > 50000 ? undefined : start}
          className="mt-8 inline-flex min-h-13 items-center justify-center gap-3 rounded-tui bg-accent px-6 font-bold text-accent-ink transition-colors hover:bg-ink hover:text-[var(--bg-base)] sm:self-start">
          <Icon name="new" size={16} /> Share your text
        </a>
        <div className="mt-10 max-w-sm border-t border-line pt-6 sm:mt-12"><OpenCode /></div>
      </main>
      <footer className="border-t border-line px-5 py-4 text-center text-[13px] leading-relaxed text-ink-2">
        Siapa pun yang punya tautan bisa membuka isinya. Aktifkan PIN di editor untuk membatasi akses.
      </footer>
    </div>
  );
}
