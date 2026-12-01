import { NextResponse } from "next/server";
import { getRawClip, hashPin, isValidId } from "@/lib/store";

export const dynamic = "force-dynamic";

// ponytail: in-memory attempt counter per instance; move to Redis INCR when multi-instance rate limiting matters.
const attempts = new Map<string, { count: number; until: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  const now = Date.now();
  const record = attempts.get(id);
  if (record && record.until > now) {
    return NextResponse.json({ ok: false, error: "Terlalu banyak percobaan. Tunggu 1 menit." }, { status: 429 });
  }

  let pin = "";
  try {
    pin = String((await req.json()).pin ?? "");
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const clip = await getRawClip(id);
  if (!clip.pinHash) return NextResponse.json({ ok: true });

  if (clip.pinHash === pin || clip.pinHash === hashPin(pin)) {
    attempts.delete(id);
    // Token sengaja tidak dikirim: klien sudah memegang PIN dan mengirimnya via header x-pin.
    return NextResponse.json({ ok: true });
  }

  const count = (record && record.until <= now ? 0 : record?.count ?? 0) + 1;
  attempts.set(id, {
    count: count >= MAX_ATTEMPTS ? 0 : count,
    until: count >= MAX_ATTEMPTS ? now + LOCKOUT_MS : 0,
  });
  return NextResponse.json({ ok: false, error: "PIN salah" }, { status: 403 });
}
