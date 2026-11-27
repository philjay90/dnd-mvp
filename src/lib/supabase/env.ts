/**
 * Where the database lives. The URL and the publishable key are PUBLIC by
 * design (they ship to every browser; the database's row-level security rules
 * are what protect the data), so defaults are kept here. Environment variables
 * override them, e.g. for a separate test project. Secret keys never go here.
 */
const DEFAULT_URL = "https://bshqqypxnkjgsbgmetvr.supabase.co";
const DEFAULT_PUBLISHABLE_KEY = "sb_publishable_pRzJ2Yz5g9_pXxV-V9Iwxg_ALBE4fo7";

export function supabaseEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_PUBLISHABLE_KEY;
  return { url, key };
}
