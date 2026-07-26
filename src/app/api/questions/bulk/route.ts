import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/auth-guard";

const DIFFICULTIES = ["muito_facil", "facil", "media", "dificil", "muito_dificil"];

function parseIds(ids: unknown): string[] | null {
  if (!Array.isArray(ids) || ids.length === 0) return null;
  if (!ids.every((i) => typeof i === "string")) return null;
  return ids as string[];
}

// Mudar a dificuldade de várias questões de uma vez.
export async function PATCH(req: NextRequest) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.response;

  const body = await req.json();
  const ids = parseIds(body.ids);
  const difficulty: unknown = body.difficulty;

  if (!ids) {
    return NextResponse.json({ error: "Lista de IDs inválida." }, { status: 400 });
  }
  if (typeof difficulty !== "string" || !DIFFICULTIES.includes(difficulty)) {
    return NextResponse.json({ error: "Dificuldade inválida." }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from("questions")
    .update({ difficulty })
    .in("id", ids)
    .select("id");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ updated: data?.length ?? 0 });
}

// Ações destrutivas em lote: apagar questões ou limpar estatísticas.
// Body: { action: "delete" | "clear_stats", ids: string[] }
export async function POST(req: NextRequest) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.response;

  const body = await req.json();
  const ids = parseIds(body.ids);
  const action: unknown = body.action;

  if (!ids) {
    return NextResponse.json({ error: "Lista de IDs inválida." }, { status: 400 });
  }

  if (action === "clear_stats") {
    // Zera as estatísticas acumuladas (taxa de acerto, votos por alternativa).
    // Os logs individuais (Histórico de Partidas) NÃO são afetados.
    const { error } = await supabaseAdmin
      .from("question_stats")
      .delete()
      .in("question_id", ids);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, cleared: ids.length });
  }

  if (action === "delete") {
    // Remove primeiro os registros dependentes para evitar órfãos / erro de FK,
    // depois apaga a própria questão.
    await supabaseAdmin.from("question_logs").delete().in("question_id", ids);
    await supabaseAdmin.from("question_stats").delete().in("question_id", ids);

    const { data, error } = await supabaseAdmin
      .from("questions")
      .delete()
      .in("id", ids)
      .select("id");
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, deleted: data?.length ?? 0 });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}
