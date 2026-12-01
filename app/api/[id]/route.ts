import { NextResponse } from "next/server";
import { getClip, isValidId, saveClip, type SaveBody } from "@/lib/store";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  const clip = await getClip(id, req.headers.get("x-pin") ?? "");
  return NextResponse.json(clip, { headers: { "Cache-Control": "no-store" } });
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
