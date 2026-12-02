import "server-only";
import { createClient } from "@supabase/supabase-js";
import { config } from "../config";

// Service-role client: bypasses Row Level Security. Use only for admin actions
// (inviting parents) after checking that the caller is a superadmin.
export const adminReady = () => Boolean(config.supabaseUrl && process.env.SUPABASE_SERVICE_ROLE_KEY);

export function supabaseAdmin() {
  return createClient(config.supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
