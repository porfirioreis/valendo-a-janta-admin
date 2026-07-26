import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/auth-guard";

// Editar uma questão e seus campos de classificação/origem.
// Grava direto na tabela `questions`, então passa a valer para os jogadores.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.response;

  const { id } = await params;
  const body = await req.json();

  // Só aceita os campos editáveis
  const allowed = [
    "question",
    "answer_a",
    "answer_b",
    "answer_c",
    "answer_d",
    "correct",
    "explanation",
    "category",
    "subcategory",
    "subcategory_class",
    "difficulty",
    "source_id",
  ] as const;
  const update: Record<string, string> = {};
  for (const key of allowed) {
    if (typeof body[key] === "string") update[key] = body[key];
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "Nenhum campo válido para atualizar." }, { status: 400 });
  }

  if (update.correct && !["a", "b", "c", "d"].includes(update.correct)) {
    return NextResponse.json({ error: "Alternativa correta inválida." }, { status: 400 });
  }

  const difficulties = ["muito_facil", "facil", "media", "dificil", "muito_dificil"];
  if (update.difficulty && !difficulties.includes(update.difficulty)) {
    return NextResponse.json({ error: "Dificuldade inválida." }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from("questions")
    .update(update)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ question: data });
}
