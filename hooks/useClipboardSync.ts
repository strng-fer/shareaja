"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePendingDraft } from "@/components/DraftProvider";
import type { ClipFile, PublicClip } from "@/lib/store";

export type SyncState = "loading" | "synced" | "unsaved" | "saving" | "error" | "burned" | "sent" | "locked" | "encrypted";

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
  const pending = usePendingDraft();
  const locked = Boolean(initial.locked);
  const encrypted = initial.text?.startsWith(PREFIX) || initial.file?.data.startsWith(PREFIX);
  const startText = locked || encrypted ? "" : initial.text ?? "";
  const startFile = locked || encrypted ? null : initial.file ?? null;

  const [text, setText] = useState(startText);
  const [file, setFile] = useState<ClipFile | null>(startFile);
  const [burn, setBurn] = useState(Boolean(initial.burn));
  const [readOnly, setReadOnly] = useState(Boolean(initial.readOnly));
  const [pin, setPin] = useState("");
  const [e2ee, setE2ee] = useState(false);
  const [state, setState] = useState<SyncState>(locked ? "locked" : encrypted ? "loading" : initial.burned ? "burned" : "synced");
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

  const pendingEncrypted = useRef<PublicClip | null>(null);
  const revisionRef = useRef(initial.revision);
  const loadingRef = useRef(false);
  const [backupFailed, setBackupFailed] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [viewer, setViewer] = useState(Boolean(initial.readOnly));
  const hidden = state === "locked" || state === "encrypted";
  const canEdit = !hidden && !viewer && state !== "burned" && state !== "sent" && state !== "loading";
  const editableRef = useRef(canEdit);
  editableRef.current = canEdit;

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
    (value: Snapshot | null) => {
      try {
        if (value) localStorage.setItem(backupKey, JSON.stringify(value));
        else localStorage.removeItem(backupKey);
        setBackupFailed(false);
      } catch {
        setBackupFailed(true);
      }
    },
    [backupKey],
  );

  const applyServer = useCallback(
    async (data: PublicClip, quiet: boolean) => {
      if (data.locked) {
        pauseRef.current = true;
        textRef.current = "";
        fileRef.current = null;
        writeBackup(null);
        setState("locked");
        setText("");
        setFile(null);
        setNotice(null);
        return;
      }

      if (data.exists === false && !data.burned) {
        // An expired or consumed clipboard must never be republished by polling.
        if (textRef.current || fileRef.current) {
          pauseRef.current = true;
          setNotice({ kind: "info", message: "Isi tidak lagi tersedia di server. Salin draf ini sebelum menutup tab." });
          setState("unsaved");
        } else {
          setState("synced");
        }
        return;
      }

      if (data.burned) {
        pauseRef.current = true;
        writeBackup(null);
      }
      const version = versionRef.current;
      setReadOnly(Boolean(data.readOnly));
      setViewer(Boolean(data.readOnly && !pinRef.current));
      let incoming = data.text ?? "";
      let incomingFile = data.file ?? null;
      const secret = secretRef.current;
      if (incoming.startsWith(PREFIX) || incomingFile?.data.startsWith(PREFIX)) {
        e2eeRef.current = true;
        setE2ee(true);
        try {
          if (!secret) throw new Error();
          incoming = await decryptText(incoming, secret);
          if (incomingFile) incomingFile = { ...incomingFile, data: await decryptText(incomingFile.data, secret) };
        } catch {
          pendingEncrypted.current = data;
          pauseRef.current = true;
          setText("");
          setFile(null);
          setState("encrypted");
          setNotice({ kind: "error", message: secret
            ? "Kunci tidak cocok. Buka kembali tautan lengkap dari pengirim."
            : "Kunci enkripsi tidak ada. Minta tautan lengkap dari pengirim." });
          return;
        }
      }
      if (version !== versionRef.current || editingRef.current) return;
      pendingEncrypted.current = null;
      revisionRef.current = data.revision;
      const changed = incoming !== textRef.current || incomingFile?.data !== fileRef.current?.data;
      setSaved({ text: incoming, file: incomingFile });
      textRef.current = incoming;
      fileRef.current = incomingFile;
      setText(incoming);
      setFile(incomingFile);
      if (data.burned) {
        setBurn(false);
        setState("burned");
        setNotice({ kind: "info", message: "Sekali baca. Salin atau unduh isi sebelum menutup halaman ini." });
        return;
      }
      writeBackup(data.hasPin || e2eeRef.current ? null : { text: incoming, file: incomingFile });
      if (quiet && changed) setNotice({ kind: "info", message: "Diperbarui dari perangkat lain." });
      setState("synced");
    },
    [writeBackup],
  );

  const load = useCallback(
    async (quiet: boolean, force = false) => {
      if (loadingRef.current || savingRef.current || (pauseRef.current && !force)) return;
      if (!force && editingRef.current) return;
      loadingRef.current = true;
      if (force) {
        if (!editableRef.current) {
          loadingRef.current = false;
          return;
        }
        if (debounceRef.current) clearTimeout(debounceRef.current);
        editingRef.current = false;
        pauseRef.current = false;
      }
      const version = versionRef.current;
      if (!quiet) setState("loading");
      try {
        const headers: Record<string, string> = {};
        if (pinRef.current) headers["x-pin"] = pinRef.current;
        if (quiet && revisionRef.current) headers["If-None-Match"] = '"' + revisionRef.current + '"';
        const res = await fetch(endpoint, { headers, cache: "no-store" });
        if (res.status === 304) {
          if (state === "error" && !editingRef.current) {
            setState("synced");
            setNotice(null);
          }
          return;
        }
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
      } finally {
        loadingRef.current = false;
      }
    },
    [applyServer, endpoint, state],
  );

  const save = useCallback(async () => {
    if (savingRef.current || !editableRef.current) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    savingRef.current = true;
    const version = versionRef.current;
    const plain = textRef.current;
    const plainFile = fileRef.current;
    setState("saving");
    setNotice(null);

    try {
      writeBackup(burn || pin || e2eeRef.current ? null : { text: plain, file: plainFile });

      let outbound = plain;
      let outboundFile = plainFile;
      if (e2eeRef.current && (plain.length > 0 || plainFile)) {
        if (!secretRef.current) {
          secretRef.current = randomSecret();
          history.replaceState(null, "", `#${secretRef.current}`);
          setShareUrl(location.href);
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

      revisionRef.current = (await res.json()).revision;
      if (pin.trim()) pinRef.current = pin.trim();
      if (versionRef.current !== version) {
        setState("unsaved");
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => void saveRef.current(), 100);
        return;
      }
      editingRef.current = false;
      setViewer(Boolean(readOnly && hasContent && !pinRef.current));
      setSaved({ text: plain, file: plainFile });
      pauseRef.current = Boolean(burn && hasContent);
      setState(pauseRef.current ? "sent" : "synced");
    } catch (err) {
      setState("error");
      setNotice({
        kind: "error",
        message: `${(err as Error).message}. Salin isi sebelum menutup tab.`,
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
      if (!editableRef.current) return;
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
      writeBackup((next.burn ?? burn) || pin || e2eeRef.current ? null : { text: textRef.current, file: fileRef.current });
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => void saveRef.current(), 600);
    },
    [writeBackup, burn, pin],
  );

  const clear = useCallback(() => {
    if (!editableRef.current) return;
    versionRef.current += 1;
    editingRef.current = true;
    textRef.current = "";
    fileRef.current = null;
    setText("");
    setFile(null);
    setBurn(false);
    setReadOnly(false);
    setPin("");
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
    if (!editableRef.current) return;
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
    setShareUrl(location.href);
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

    const shared = new URLSearchParams(location.search).get("text");
    if (shared !== null) history.replaceState(null, "", location.pathname + location.hash);
    setShareUrl(location.href);
    const imported = pending.current?.id === id ? pending.current : null;
    if (imported) pending.current = null;

    if (initial.locked) {
      writeBackup(null);
      pauseRef.current = true;
    } else if (initial.burned || encrypted) {
      void applyServer(initial, false);
    } else if (imported && !initial.exists) {
      edit({ text: imported.text, file: imported.file });
    } else if (shared) {
      edit({ text: shared });
    } else if (!initial.exists && !editingRef.current) {
      const backup = readBackup();
      if (backup && (backup.text || backup.file)) {
        textRef.current = backup.text ?? "";
        fileRef.current = backup.file ?? null;
        setText(textRef.current);
        setFile(fileRef.current);
        pauseRef.current = true;
        setState("unsaved");
        setNotice({ kind: "info", message: "Draf lokal dipulihkan. Tekan Simpan untuk membagikannya kembali." });
      }
    }

    // Strict Mode remounts effects after consuming a single-use import.
    if (editingRef.current) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => void saveRef.current(), 600);
    }

    // A corrected fragment can arrive without a new page navigation.
    function onHashChange() {
      const key = location.hash.slice(1);
      if (key === secretRef.current) return;
      const pending = pendingEncrypted.current;
      if (pending) {
        secretRef.current = key;
        setShareUrl(location.href);
        setNotice(null);
        pauseRef.current = Boolean(pending.burned);
        void applyServer(pending, false);
      } else if (!editingRef.current && !savingRef.current && !pauseRef.current) {
        location.reload();
      }
    }
    window.addEventListener("hashchange", onHashChange);
    const tick = setInterval(() => {
      if (!document.hidden) void loadRef.current(true);
    }, 3000);

    return () => {
      window.removeEventListener("hashchange", onHashChange);
      clearInterval(tick);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dirty = text !== saved.text || file?.data !== saved.file?.data;

  useEffect(() => {
    if (!canEdit || (!dirty && state !== "unsaved" && state !== "saving")) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [canEdit, dirty, state]);

  return {
    id,
    canEdit,
    hidden,
    shareUrl,
    backupFailed,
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
