import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../env.ts";

/**
 * Client avec la clé service : contourne la sécurité par ligne.
 * À utiliser uniquement côté serveur, après avoir vérifié qui fait la demande.
 */
export function adminClient() {
  return createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
