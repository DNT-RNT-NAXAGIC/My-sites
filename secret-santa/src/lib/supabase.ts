import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://vvbdltvhaczslcxstknb.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ2YmRsdHZoYWN6c2xjeHN0a25iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzMjY0NjMsImV4cCI6MjEwOTkwMjQ2M30.700KIt3Hbpd9Q9vGzejM3Pzi63nUHCURemFQSA1A98M";
export const EVENT_CODE = new URLSearchParams(window.location.search).get("code")?.trim().toUpperCase() || "WBBARXEQ";
export const PHOTO_BUCKET = "participant-photos";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});
