import { createClient } from "@supabase/supabase-js";

// Cliente ADMIN — usa a service_role key. SOMENTE para uso no servidor
// (route handlers / server components). Nunca importar em componentes "use client".
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);
