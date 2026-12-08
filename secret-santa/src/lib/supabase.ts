import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://vvbdltvhaczslcxstknb.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xQA5BULapm_vo-eEXSTSmw_Bp50mL7D";
export const EVENT_CODE = new URLSearchParams(window.location.search).get("code")?.trim().toUpperCase() || "WBBARXEQ";
export const PHOTO_BUCKET = "participant-photos";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});
