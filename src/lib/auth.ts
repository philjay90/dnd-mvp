import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

/** For pages that need a signed-in player. Redirects to the title screen otherwise. */
export async function requireUser() {
  const supabase = await supabaseServer();
  if (!supabase) redirect("/");
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, user: data.user };
}
