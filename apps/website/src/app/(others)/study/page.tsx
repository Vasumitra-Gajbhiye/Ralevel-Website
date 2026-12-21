import { getAuthSession } from "@/lib/getAuthSession";
import { redirect } from "next/navigation";

export default async function StudyPage() {
  const session = await getAuthSession();
  redirect(session ? "/dashboard" : "/sign-in?redirect_url=/dashboard");
}
