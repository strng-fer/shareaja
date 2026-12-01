import { notFound } from "next/navigation";
import { ClipboardShell } from "@/components/ClipboardShell";
import { getClip, isValidId, storageKind } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ClipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidId(id)) notFound();

  const initial = await getClip(id);
  return <ClipboardShell id={id} initial={initial} storage={storageKind} version="1.1.0" />;
}
