import { NextResponse } from "next/server";
import { getClip, isValidId, saveClip, type SaveBody } from "@/lib/store";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  const clip = await getClip(id, req.headers.get("x-pin") ?? "");
  // Check authorization and one-time reads before considering a cached revision.
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (clip.revision) {
    const etag = '"' + clip.revision + '"';
    headers.set("ETag", etag);
    if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  }
  return NextResponse.json(clip, { headers });
}

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  let data: SaveBody;
  try {
    data = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { status, body } = await saveClip(id, data, req.headers.get("x-pin") ?? "");
  return NextResponse.json(body, { status });
}
