import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

// IDs de usuários com permissão de administrador. Definido no servidor
// (nunca no cliente), então não é editável por quem usa o app.
// Configure em .env.local / Vercel como ADMIN_USER_IDS="id1,id2,...".
const ADMIN_IDS = (process.env.ADMIN_USER_IDS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export interface AdminOk {
  ok: true;
  userId: string;
}
export interface AdminFail {
  ok: false;
  response: NextResponse;
}

// Valida o Bearer token da requisição e confirma que o usuário é admin.
// Uso: const gate = await requireAdmin(req); if (!gate.ok) return gate.response;
export async function requireAdmin(req: Request): Promise<AdminOk | AdminFail> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Não autenticado." }, { status: 401 }),
    };
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sessão inválida." }, { status: 401 }),
    };
  }

  if (ADMIN_IDS.length === 0 || !ADMIN_IDS.includes(data.user.id)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sem permissão de administrador." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, userId: data.user.id };
}
