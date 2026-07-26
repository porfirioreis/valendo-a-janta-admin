import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/auth-guard";

export async function GET(req: NextRequest) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.response;

  const { data, error } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const users = data.users.map((u) => {
    const meta = u.user_metadata ?? {};
    return {
      id: u.id,
      email: u.email ?? "",
      nome: (meta.display_name as string) ?? null,
      nomeGuerra: (meta.nome_guerra as string) ?? null,
      avatar: (meta.avatar as string) ?? null,
      avatarNome: (meta.avatar_nome as string) ?? null,
      createdAt: u.created_at,
      lastSignIn: u.last_sign_in_at ?? null,
      banned: !!u.banned_until && new Date(u.banned_until).getTime() > Date.now(),
    };
  });

  // Mais recentes primeiro
  users.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

  return NextResponse.json({ users });
}
