import type { ClipFile } from "./store";

export async function readAttachment(file: File): Promise<ClipFile> {
  if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran file maksimal 5MB.");
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("File tidak bisa dibaca. Pilih ulang file."));
    reader.readAsDataURL(file);
  });
  return { name: file.name, type: file.type || "application/octet-stream", data };
}
