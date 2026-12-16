import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { localClient } from "@/lib/local-backend";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** "local" (default): everything in this browser. "supabase": the real backend. */
export const backend = process.env.NEXT_PUBLIC_BACKEND === "supabase" ? "supabase" : "local";

export const supabaseConfigErrorMessage =
  "Authentication is unavailable right now. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.";

let browserSupabaseClient: SupabaseClient | null = null;

export function getSupabaseClient() {
  // ponytail: cast covers only the auth/from calls this app makes, see lib/local-backend.ts
  // (its methods touch localStorage only when called, which happens in effects/handlers, never during SSR)
  if (backend === "local") return localClient as unknown as SupabaseClient;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  browserSupabaseClient ??= createClient(supabaseUrl, supabaseAnonKey);
  return browserSupabaseClient;
}
