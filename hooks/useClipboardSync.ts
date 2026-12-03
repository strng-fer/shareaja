"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ClipFile, PublicClip } from "@/lib/store";

export type SyncState = "loading" | "synced" | "unsaved" | "saving" | "error" | "burned" | "locked";

export type Notice = { kind: "error" | "info"; message: string; action?: { label: string; run: () => void } };

const PREFIX = "e2ee:";

function toBase64(buf: Uint8Array) {
  let out = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < buf.length; i += CHUNK) out += String.fromCharCode(...buf.subarray(i, i + CHUNK));
  return btoa(out);
}

async function deriveKey(secret: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function encryptText(plain: string, secret: string) {
  const key = await deriveKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain));
  const buf = new Uint8Array(iv.length + cipher.byteLength);
  buf.set(iv, 0);
  buf.set(new Uint8Array(cipher), iv.length);
  return PREFIX + toBase64(buf);
}

async function decryptText(value: string, secret: string) {
  if (!value.startsWith(PREFIX)) return value;
  const raw = atob(value.slice(PREFIX.length));
  const buf = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  const key = await deriveKey(secret);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  return new TextDecoder().decode(plain);
}

export function randomSecret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");
}

type Snapshot = { text: string; file: ClipFile | null };

export function useClipboardSync(id: string, initial: PublicClip) {
  const locked = Boolean(initial.locked);
  const startText = locked ? "" : initial.text ?? "";
  const startFile = locked ? null : initial.file ?? null;

  const [text, setText] = useState(startText);
  const [file, setFile] = useState<ClipFile | null>(startFile);
  const [burn, setBurn] = useState(Boolean(initial.burn));
  const [readOnly, setReadOnly] = useState(Boolean(initial.readOnly));
  const [pin, setPin] = useState("");
  const [e2ee, setE2ee] = useState(false);
  const [state, setState] = useState<SyncState>(locked ? "locked" : "synced");
  const [saved, setSaved] = useState<Snapshot>({ text: startText, file: startFile });
  const [notice, setNotice] = useState<Notice | null>(null);

  const textRef = useRef(startText);
  const fileRef = useRef<ClipFile | null>(startFile);
  const pinRef = useRef("");
  const secretRef = useRef("");
  const versionRef = useRef(0);
  const savingRef = useRef(false);
  const editingRef = useRef(false);
  const pauseRef = useRef(false);
  const e2eeRef = useRef(false);

  const backupKey = `clip_backup:${id}`;
  const endpoint = `/api/${id}`;

  const readBackup = useCallback((): Snapshot | null => {
    try {
      const raw = localStorage.getItem(backupKey);
      return raw ? (JSON.parse(raw) as Snapshot) : null;
    } catch {
      return null;
    }
  }, [backupKey]);

  const writeBackup = useCallback(
    (value: Snapshot) => {
      try {
        localStorage.setItem(backupKey, JSON.stringify(value));
      } catch {}
    },
    [backupKey],
  );

  const applyServer = useCallback(
    async (data: PublicClip, quiet: boolean) => {
      if (data.locked) {
        pauseRef.current = true;
        setState("locked");
        setNotice({ kind: "info", message: "Clipboard ini dilindungi PIN. Masukkan 4–6 digit PIN untuk membuka isi teks." });
        return;
      }

      if (data.burned) {
        pauseRef.current = true;
        const burnedText = data.text ?? "";
        textRef.current = burnedText;
        fileRef.current = null;
        setText(burnedText);
        setFile(null);
        setSaved({ text: burnedText, file: null });
        setBurn(false);
        setState("burned");
        try {
          localStorage.removeItem(backupKey);
        } catch {}
        return;
      }

      if (data.exists === false) {
        if (textRef.current.length > 0 || fileRef.current) {
          if (quiet) void saveRef.current();
          return;
        }
        const backup = readBackup();
        if (backup && (backup.text || backup.file)) {
          textRef.current = backup.text ?? "";
          fileRef.current = backup.file ?? null;
          setText(backup.text ?? "");
          setFile(backup.file ?? null);
          setState("unsaved");
          setNotice({ kind: "info", message: "Draf dipulihkan dari penyimpanan lokal." });
          return;
        }
        setState("synced");
        return;
      }

      setReadOnly(Boolean(data.readOnly));

      let incoming = data.text ?? "";
      let incomingFile = data.file ?? null;
      const secret = secretRef.current;

      if (incoming.startsWith(PREFIX) || incomingFile?.data.startsWith(PREFIX)) {
        e2eeRef.current = true;
        setE2ee(true);
        if (!secret) {
          setState("synced");
          setNotice({ kind: "error", message: "Isi clipboard terenkripsi E2EE. Kunci tidak ada di tautan ini." });
          return;
        }
        try {
          if (incoming.startsWith(PREFIX)) incoming = await decryptText(incoming, secret);
          if (incomingFile?.data.startsWith(PREFIX)) {
            incomingFile = { ...incomingFile, data: await decryptText(incomingFile.data, secret) };
          }
        } catch {
          setState("error");
          setNotice({ kind: "error", message: "Gagal mendekripsi isi. Kunci E2EE tidak cocok." });
          return;
        }
      }

      const changed = incoming !== textRef.current || incomingFile?.data !== fileRef.current?.data;
      setSaved({ text: incoming, file: incomingFile });
      if (!editingRef.current) {
        textRef.current = incoming;
        fileRef.current = incomingFile;
        setText(incoming);
        setFile(incomingFile);
      }
      writeBackup({ text: incoming, file: incomingFile });
      if (quiet && changed) setNotice({ kind: "info", message: "Diperbarui dari perangkat lain." });
      setState("synced");
    },
    [backupKey, readBackup, writeBackup],
  );

  const load = useCallback(
    async (quiet: boolean, force = false) => {
      if (!force && (editingRef.current || savingRef.current || pauseRef.current)) return;
      if (force) {
        editingRef.current = false;
        pauseRef.current = false;
      }
      const version = versionRef.current;
      if (!quiet) setState("loading");
      try {
        const headers: Record<string, string> = {};
        if (pinRef.current) headers["x-pin"] = pinRef.current;
        const res = await fetch(endpoint, { headers, cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as PublicClip;
        if (versionRef.current !== version || editingRef.current || savingRef.current) return;
        await applyServer(data, quiet);
      } catch {
        setState("error");
        setNotice({
          kind: "error",
          message: "Gagal memuat dari server. Periksa koneksi lalu coba lagi.",
          action: { label: "Coba Muat Lagi", run: () => void loadRef.current(false) },
        });
      }
    },
    [applyServer, endpoint],
  );

  const save = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    const version = versionRef.current;
    const plain = textRef.current;
    const plainFile = fileRef.current;
    setState("saving");
    setNotice(null);

    try {
      writeBackup({ text: plain, file: plainFile });

      let outbound = plain;
      let outboundFile = plainFile;
      if (e2eeRef.current && (plain.length > 0 || plainFile)) {
        if (!secretRef.current) {
          secretRef.current = randomSecret();
          history.replaceState(null, "", `#${secretRef.current}`);
        }
        if (plain.length > 0) outbound = await encryptText(plain, secretRef.current);
        if (plainFile && !plainFile.data.startsWith(PREFIX)) {
          outboundFile = { ...plainFile, data: await encryptText(plainFile.data, secretRef.current) };
        }
      }

      const hasContent = plain.length > 0 || plainFile !== null;
      const payload: Record<string, unknown> = {
        text: outbound,
        file: outboundFile,
        burn: burn && hasContent,
        readOnly: readOnly && hasContent,
      };
      if (pin.trim()) payload.pin = pin.trim();

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (pinRef.current) headers["x-pin"] = pinRef.current;

      const res = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify(payload) });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Gagal menyimpan");
      }

      if (pin.trim()) pinRef.current = pin.trim();
      if (versionRef.current === version) editingRef.current = false;
      setSaved({ text: plain, file: plainFile });
      pauseRef.current = Boolean(burn && hasContent);
      setState(pauseRef.current ? "burned" : "synced");
    } catch (err) {
      setState("error");
      setNotice({
        kind: "error",
        message: `${(err as Error).message}. Draf tetap diamankan di penyimpanan lokal.`,
        action: { label: "Coba Simpan Lagi", run: () => void saveRef.current() },
      });
    } finally {
      savingRef.current = false;
    }
  }, [burn, endpoint, pin, readOnly, writeBackup]);

  const saveRef = useRef(save);
  saveRef.current = save;
  const loadRef = useRef(load);
  loadRef.current = load;

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const edit = useCallback(
    (next: { text?: string; file?: ClipFile | null; burn?: boolean; readOnly?: boolean }) => {
      versionRef.current += 1;
      editingRef.current = true;
      if (next.text !== undefined) {
        textRef.current = next.text;
        setText(next.text);
      }
      if (next.file !== undefined) {
        fileRef.current = next.file;
        setFile(next.file);
      }
      if (next.burn !== undefined) setBurn(next.burn);
      if (next.readOnly !== undefined) setReadOnly(next.readOnly);
      setState("unsaved");
      setNotice(null);
      writeBackup({ text: textRef.current, file: fileRef.current });
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => void saveRef.current(), 600);
    },
    [writeBackup],
  );

  const clear = useCallback(() => {
    versionRef.current += 1;
    editingRef.current = true;
    textRef.current = "";
    fileRef.current = null;
    setText("");
    setFile(null);
    setBurn(false);
    setReadOnly(false);
    setPin("");
    pinRef.current = "";
    pauseRef.current = false;
    try {
      localStorage.removeItem(backupKey);
    } catch {}
    void saveRef.current();
  }, [backupKey]);

  const unlock = useCallback(
    async (entered: string) => {
      const res = await fetch(`${endpoint}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: entered }),
      });
      if (!res.ok) {
        setNotice({ kind: "error", message: "PIN salah. Coba lagi." });
        return false;
      }
      pinRef.current = entered;
      setPin(entered);
      pauseRef.current = false;
      editingRef.current = false;
      setNotice(null);
      await loadRef.current(false);
      return true;
    },
    [endpoint],
  );

  const toggleE2ee = useCallback((value: boolean) => {
    e2eeRef.current = value;
    setE2ee(value);
    if (value) {
      if (!window.location.hash) {
        secretRef.current = randomSecret();
        history.replaceState(null, "", `#${secretRef.current}`);
      }
    } else if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname);
      secretRef.current = "";
    }
    if (textRef.current.length > 0 || fileRef.current) {
      versionRef.current += 1;
      editingRef.current = true;
      void saveRef.current();
    }
  }, []);

  useEffect(() => {
    secretRef.current = window.location.hash.slice(1);
    if (secretRef.current) {
      e2eeRef.current = true;
      setE2ee(true);
    }

    if (initial.locked || initial.text?.startsWith(PREFIX) || initial.burned) {
      void loadRef.current(false);
    } else if (initial.exists === false) {
      const backup = readBackup();
      if (backup && (backup.text || backup.file)) {
        textRef.current = backup.text ?? "";
        fileRef.current = backup.file ?? null;
        setText(backup.text ?? "");
        setFile(backup.file ?? null);
        setState("unsaved");
      }
    }

    const params = new URLSearchParams(window.location.search);
    const shared = params.get("text");
    if (shared) {
      history.replaceState(null, "", window.location.pathname + window.location.hash);
      edit({ text: shared });
    }

    const tick = setInterval(() => {
      if (!document.hidden) void loadRef.current(true);
    }, 3000);

    return () => {
      clearInterval(tick);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dirty = text !== saved.text || file?.data !== saved.file?.data;

  return {
    id,
    text,
    file,
    burn,
    readOnly,
    pin,
    e2ee,
    state,
    notice,
    dirty,
    locked,
    setPin,
    edit,
    save,
    load,
    clear,
    unlock,
    setE2ee: toggleE2ee,
    setNotice,
  };
}
