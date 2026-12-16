"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/Icon";

export function TopBar({ id }: { id?: string }) {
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
    <header className="flex min-h-[56px] items-center justify-between gap-2 border-b border-line px-3 pt-[env(safe-area-inset-top)] sm:gap-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <a href="/" className="flex h-11 items-center gap-2 text-[17px] font-bold tracking-[-0.02em] text-ink sm:text-[18px]">
          <BrandMark size={21} />
          ShareAja
        </a>
        {id && <span className="hidden font-mono text-[12px] text-ink-3 sm:inline">/{id}</span>}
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
        {id && <a
          href="/new"
          className="flex h-10 items-center gap-1.5 rounded-tui border border-line px-3 text-[13px] font-medium text-ink hover:border-line-strong sm:h-9"
        >
          <Icon name="new" />
          Baru
        </a>}
      </div>
    </header>
  );
}
