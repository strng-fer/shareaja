import { redirect } from "next/navigation";
import { randomId } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function NewClip() {
  redirect(`/${randomId()}`);
}
