import { supabase } from "@/lib/supabase";

// Wrapper de fetch para as rotas /api do admin: anexa o access_token da
// sessão atual do Supabase no header Authorization, para o servidor validar.
export async function apiFetch(input: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  return fetch(input, { ...init, headers });
}
