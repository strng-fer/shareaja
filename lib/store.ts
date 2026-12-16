import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type ClipFile = { name: string; type: string; data: string };

export type Clip = {
  revision?: string;
  text: string;
  file: ClipFile | null;
  exists: boolean;
  updatedAt: number;
  burn: boolean;
  readOnly: boolean;
  pinHash: string | null;
};

export const TTL_SECONDS = 7 * 86400;
export const TTL_MS = TTL_SECONDS * 1000;
export const MAX_CHARS = 50000;
export const MAX_FILE_CHARS = 7000000; // ~5MB base64

// Next.js can bundle the page and API independently in the same process.
const runtime = globalThis as typeof globalThis & { shareAjaClips?: Map<string, Clip> };
const memClips = runtime.shareAjaClips ?? new Map<string, Clip>();
const DISK_FILE = path.join(os.tmpdir(), "shareaja-clips.json");

const useLocalOnly = process.env.SHAREAJA_LOCAL_STORE === "1";
const kvUrl = useLocalOnly ? "" : process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const kvToken = useLocalOnly ? "" : process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const storageKind = kvUrl && kvToken ? "Redis KV" : "Memory + Local Backup";

function loadDisk() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DISK_FILE, "utf8"));
    const now = Date.now();
    for (const [k, v] of Object.entries<Clip>(parsed)) {
      if (v?.updatedAt && now - v.updatedAt < TTL_MS) memClips.set(k, v);
    }
  } catch {}
}

function saveDisk() {
  try {
    fs.writeFileSync(DISK_FILE, JSON.stringify(Object.fromEntries(memClips)), "utf8");
  } catch {}
}

if (!runtime.shareAjaClips) {
  loadDisk();
  runtime.shareAjaClips = memClips;
}

async function kv(cmd: unknown[]) {
  if (!kvUrl || !kvToken) return null;
  try {
    const res = await fetch(kvUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${kvToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmd),
      cache: "no-store",
    });
    return (await res.json()).result;
  } catch {
    return null;
  }
}

export function hashPin(pin: string) {
  return createHash("sha256").update(String(pin)).digest("hex");
}

export function randomId() {
  return randomBytes(4).toString("hex");
}

export { isValidId } from "./clip-id.ts";

async function delClip(id: string) {
  memClips.delete(id);
  saveDisk();
  await kv(["DEL", `clip:${id}`]);
}

/** Raw clip incl. pinHash. exists:false membedakan "belum ada / kadaluarsa" dari "sengaja dikosongkan". */
export async function getRawClip(id: string): Promise<Clip> {
  let item: Clip | null = null;
  if (kvUrl && kvToken) {
    const raw = await kv(["GET", `clip:${id}`]);
    if (raw) {
      try {
        item = JSON.parse(raw as string);
      } catch {}
    }
  } else {
    item = memClips.get(id) ?? null;
  }

  if (!item) return { text: "", file: null, exists: false, updatedAt: 0, burn: false, readOnly: false, pinHash: null };
  if (Date.now() - item.updatedAt > TTL_MS) {
    await delClip(id);
    return { text: "", file: null, exists: false, updatedAt: 0, burn: false, readOnly: false, pinHash: null };
  }
  if (!item.burn) {
    item.updatedAt = Date.now();
    memClips.set(id, item);
    saveDisk();
  }
  return item;
}

export type PublicClip = {
  revision?: string;
  text?: string;
  file?: ClipFile | null;
  updatedAt: number;
  exists: boolean;
  burn?: boolean;
  burned?: boolean;
  locked?: boolean;
  hasPin?: boolean;
  readOnly?: boolean;
};

export async function getClip(id: string, clientPin = ""): Promise<PublicClip> {
  const clip = await getRawClip(id);
  const pinMatches = Boolean(clip.pinHash) && (clip.pinHash === clientPin || clip.pinHash === hashPin(clientPin));

  if (clip.pinHash && !pinMatches) {
    return { locked: true, hasPin: true, readOnly: clip.readOnly, updatedAt: clip.updatedAt, exists: clip.exists };
  }
  if (clip.burn && (clip.text || clip.file)) {
    await delClip(id);
    return {
      text: clip.text || "",
      file: clip.file || null,
      updatedAt: clip.updatedAt,
      burn: true,
      burned: true,
      readOnly: clip.readOnly,
      hasPin: Boolean(clip.pinHash),
      exists: false,
    };
  }
  return {
    revision: clip.revision,
    text: clip.text || "",
    file: clip.file || null,
    updatedAt: clip.updatedAt,
    burn: clip.burn,
    readOnly: clip.readOnly,
    hasPin: Boolean(clip.pinHash),
    exists: clip.exists,
  };
}

export async function setClip(
  id: string,
  text: string,
  opts: { burn?: boolean; readOnly?: boolean; pinHash?: string | null; file?: ClipFile | null } = {},
) {
  const hasContent = Boolean(text || opts.file);
  const clip: Clip = {
    revision: randomBytes(12).toString("hex"),
    text: text || "",
    file: opts.file ?? null,
    exists: true,
    updatedAt: Date.now(),
    burn: Boolean(opts.burn && hasContent),
    readOnly: Boolean(opts.readOnly && hasContent),
    pinHash: hasContent ? (opts.pinHash ?? null) : null,
  };
  memClips.set(id, clip);
  saveDisk();
  await kv(["SET", `clip:${id}`, JSON.stringify(clip), "EX", TTL_SECONDS]);
  return clip;
}

export async function deleteClip(id: string) {
  await delClip(id);
}

export type SaveBody = {
  text?: string;
  file?: ClipFile | null;
  burn?: boolean;
  readOnly?: boolean;
  pin?: string;
  currentPin?: string;
};

/** Semua aturan simpan (limit, PIN, read-only) tinggal di sini supaya route tetap tipis dan bisa diuji tanpa HTTP. */
export async function saveClip(
  id: string,
  data: SaveBody,
  clientPin = "",
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (typeof data.text !== "string" || data.text.length > MAX_CHARS) {
    return { status: 413, body: { error: "Text exceeds 50000 characters limit" } };
  }
  if (data.file != null) {
    if (typeof data.file !== "object" || typeof data.file.name !== "string" || typeof data.file.type !== "string" || typeof data.file.data !== "string" || data.file.data.length > MAX_FILE_CHARS) {
      return { status: 413, body: { error: "File melebihi batas ukuran 5MB" } };
    }
  }

  const existing = await getRawClip(id);
  const pin = clientPin || data.currentPin || data.pin || "";
  const pinMatches = Boolean(existing.pinHash) && (existing.pinHash === pin || existing.pinHash === hashPin(pin));

  if (existing.pinHash && !pinMatches) return { status: 403, body: { error: "PIN diperlukan atau salah" } };
  if (existing.readOnly && !pinMatches) return { status: 403, body: { error: "Clipboard dikunci (Read-Only)" } };

  let pinHash = existing.pinHash || null;
  if (data.pin !== undefined) {
    if (data.pin === "") {
      pinHash = null;
    } else {
      const value = String(data.pin).trim();
      if (!/^\d{4,6}$/.test(value)) return { status: 400, body: { error: "PIN harus 4-6 digit angka" } };
      pinHash = hashPin(value);
    }
  }

  const readOnly = data.readOnly !== undefined ? Boolean(data.readOnly) : Boolean(existing.readOnly);
  const file = data.file !== undefined ? data.file : data.text === "" ? null : existing.file;

  const clip = await setClip(id, data.text, { burn: data.burn, readOnly, pinHash, file });
  return {
    status: 200,
    body: {
      ok: true,
      revision: clip.revision,
      updatedAt: clip.updatedAt,
      burn: clip.burn,
      readOnly: clip.readOnly,
      hasPin: Boolean(clip.pinHash),
      hasFile: Boolean(clip.file),
    },
  };
}
