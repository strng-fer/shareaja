"use client";

import { useId, useState } from "react";
import { isValidId } from "@/lib/clip-id";

export function OpenCode() {
  const inputId = useId();
  const [error, setError] = useState("");
  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      const code = String(new FormData(event.currentTarget).get("code")).trim();
      if (!isValidId(code)) {
        setError("Gunakan 3–32 huruf, angka, - atau _. Kode new dan api dicadangkan.");
        return;
      }
      window.location.assign("/" + code);
    }}>
      <div>
        <label htmlFor={inputId} className="mb-2 block text-[13px] font-medium text-ink-2">Buka kode clipboard</label>
        <span className="flex rounded-tui border border-line-strong bg-surface focus-within:border-ink-2">
          <span className="flex items-center pl-3 font-mono text-ink-3">/</span>
          <input id={inputId} name="code" onChange={() => setError("")} autoCapitalize="none" autoCorrect="off"
            spellCheck={false} placeholder="Masukkan kode" aria-invalid={Boolean(error)}
            className="min-h-11 min-w-0 flex-1 bg-transparent px-2 font-mono text-base text-ink placeholder:text-ink-3 sm:text-sm" />
          <button type="submit" className="border-l border-line-strong bg-elevated px-4 text-sm font-medium text-ink hover:bg-line">Buka</button>
        </span>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </form>
  );
}
