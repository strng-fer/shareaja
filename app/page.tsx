import { redirect } from "next/navigation";
import { randomId } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ text?: string }> }) {
  const { text } = await searchParams;
  const query = typeof text === "string" && text ? `?text=${encodeURIComponent(text)}` : "";
  redirect(`/${randomId()}${query}`);
}
