"use server";

import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export interface FormState {
  error?: string;
  message?: string;
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await supabaseServer();
  if (!supabase) return { error: "The game isn't connected to its database yet." };
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: "That email and password don't match." };
  redirect("/");
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await supabaseServer();
  if (!supabase) return { error: "The game isn't connected to its database yet." };
  const displayName = String(form.get("display_name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (displayName.length < 2 || displayName.length > 24) return { error: "Your player name must be 2-24 characters." };
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  if (error) return { error: error.message };
  if (!data.session) {
    return { message: "Check your email to confirm your account, then sign in." };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase?.auth.signOut();
  redirect("/");
}
