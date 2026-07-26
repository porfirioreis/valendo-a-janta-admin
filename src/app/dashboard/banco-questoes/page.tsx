"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { apiFetch } from "@/lib/api-fetch";
import { RefreshCw, Database, CheckCircle, Pencil, X, Save, Search, ChevronDown, ListChecks, SlidersHorizontal, Eraser, Trash2, ArrowDownUp } from "lucide-react";

interface Question {
  id: string;
  question: string;
  answer_a: string;
  answer_b: string;
  answer_c: string;
  answer_d: string;
  correct: string;
  explanation: string | null;
  category: string | null;
  subcategory: string | null;
  subcategory_class: string | null;
  difficulty: string | null;
  source_id: string | null;
  created_at: string;
}

interface Stat {
  total: number;
  correct: number;
  votes: Record<string, number>;
}

const DIFFICULTIES: { value: string; label: string; className: string }[] = [
  { value: "muito_facil", label: "Muito fácil", className: "text-green-400" },
  { value: "facil", label: "Fácil", className: "text-emerald-400" },
  { value: "media", label: "Média", className: "text-yellow-400" },
  { value: "dificil", label: "Difícil", className: "text-orange-400" },
  { value: "muito_dificil", label: "Muito difícil", className: "text-red-400" },
];

const difficultyLabel: Record<string, string> = Object.fromEntries(
  DIFFICULTIES.map((d) => [d.value, d.label])
);

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "mais_jogadas", label: "Mais jogadas" },
  { value: "menos_jogadas", label: "Menos jogadas" },
  { value: "maior_acerto", label: "Maior taxa de acerto" },
  { value: "menor_acerto", label: "Menor taxa de acerto" },
];

const sortLabel: Record<string, string> = Object.fromEntries(
  SORT_OPTIONS.map((o) => [o.value, o.label])
);

const letters = ["a", "b", "c", "d"] as const;

function pct(n: number, total: number) {
  return total === 0 ? 0 : Math.round((n / total) * 100);
}

// Normaliza texto para busca: minúsculo e sem acentos.
function normalize(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

interface EditForm {
  question: string;
  answer_a: string;
  answer_b: string;
  answer_c: string;
  answer_d: string;
  correct: string;
  explanation: string;
  category: string;
  subcategory: string;
  subcategory_class: string;
  difficulty: string;
  source_id: string;
}

export default function BancoQuestoesPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, Stat>>({});
  const [dbCategories, setDbCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [selectedDifficulties, setSelectedDifficulties] = useState<Set<string>>(new Set());
  const [minRate, setMinRate] = useState<string>("0");
  const [maxRate, setMaxRate] = useState<string>("100");
  const [search, setSearch] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  // Seleção de questões (para ações em lote)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [diffMenuOpen, setDiffMenuOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Edição
  const [editing, setEditing] = useState<Question | null>(null);
  const [form, setForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);

    const { data: qData } = await supabase
      .from("questions")
      .select("id, question, answer_a, answer_b, answer_c, answer_d, correct, explanation, category, subcategory, subcategory_class, difficulty, source_id, created_at")
      .order("category", { ascending: true });

    const list = (qData ?? []) as Question[];
    setQuestions(list);

    const { data: statsData } = await supabase
      .from("question_stats")
      .select("question_id, total, correct, votes");

    const map: Record<string, Stat> = {};
    for (const s of statsData ?? []) {
      map[s.question_id] = {
        total: s.total ?? 0,
        correct: s.correct ?? 0,
        votes: (s.votes as Record<string, number>) ?? {},
      };
    }
    setStatsMap(map);

    // Categorias em tempo real (tabela `categorias`). Se a tabela ainda não
    // existir, cai no fallback (categorias distintas das questões).
    const { data: catData, error: catError } = await supabase
      .from("categorias")
      .select("nome, ordem")
      .order("ordem", { ascending: true });

    if (!catError && catData) {
      setDbCategories(catData.map((c) => c.nome as string));
    } else {
      setDbCategories([]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchData(), 0);
    return () => window.clearTimeout(timer);
  }, [fetchData]);

  // Categorias exibidas: a tabela `categorias` (tempo real) é a fonte principal.
  // Enquanto a tabela não existir, usa as categorias distintas das questões.
  // Sempre inclui também categorias que porventura existam só nas questões.
  const categories = useMemo(() => {
    const set = new Set<string>(dbCategories);
    for (const q of questions) if (q.category) set.add(q.category);
    if (dbCategories.length > 0) {
      // Mantém a ordem da tabela e acrescenta extras (fora da tabela) ao final.
      const extras = [...set]
        .filter((c) => !dbCategories.includes(c))
        .sort((a, b) => a.localeCompare(b, "pt-BR"));
      return [...dbCategories, ...extras];
    }
    return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [dbCategories, questions]);

  // Taxa de acerto por questão (null = sem respostas ainda)
  const rateOf = useCallback(
    (id: string): number | null => {
      const s = statsMap[id];
      if (!s || s.total === 0) return null;
      return Math.round((s.correct / s.total) * 100);
    },
    [statsMap]
  );

  const toggle = (set: Set<string>, value: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    setter(next);
  };

  const allCategoriesSelected =
    categories.length > 0 && categories.every((c) => selectedCategories.has(c));
  const allDifficultiesSelected = DIFFICULTIES.every((d) => selectedDifficulties.has(d.value));

  const min = Math.max(0, Math.min(100, Number(minRate) || 0));
  const max = Math.max(0, Math.min(100, maxRate === "" ? 100 : Number(maxRate) || 0));
  // Faixa inválida (mín > máx) não filtra — mostra o aviso e mantém a lista.
  const rateFilterActive = min <= max && !(min === 0 && max === 100);

  const term = normalize(search.trim());

  const filtered = useMemo(() => {
    // Nada é exibido enquanto não houver ao menos uma categoria E uma dificuldade.
    if (selectedCategories.size === 0 || selectedDifficulties.size === 0) return [];

    return questions.filter((q) => {
      if (!q.category || !selectedCategories.has(q.category)) return false;
      if (!q.difficulty || !selectedDifficulties.has(q.difficulty)) return false;

      const rate = rateOf(q.id);
      if (rateFilterActive) {
        if (rate === null) return false;
        if (rate < min || rate > max) return false;
      }

      if (term) {
        const haystack = normalize(
          `${q.question} ${q.answer_a} ${q.answer_b} ${q.answer_c} ${q.answer_d}`
        );
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [questions, selectedCategories, selectedDifficulties, rateOf, rateFilterActive, min, max, term]);

  // Ordenação (dropdown). Questões sem respostas vão para o fim nas ordenações
  // por taxa de acerto.
  const sorted = useMemo(() => {
    const arr = [...filtered];
    const totalOf = (id: string) => statsMap[id]?.total ?? 0;
    switch (sortBy) {
      case "mais_jogadas":
        arr.sort((a, b) => totalOf(b.id) - totalOf(a.id));
        break;
      case "menos_jogadas":
        arr.sort((a, b) => totalOf(a.id) - totalOf(b.id));
        break;
      case "maior_acerto":
        arr.sort((a, b) => (rateOf(b.id) ?? -1) - (rateOf(a.id) ?? -1));
        break;
      case "menor_acerto":
        arr.sort((a, b) => (rateOf(a.id) ?? 101) - (rateOf(b.id) ?? 101));
        break;
    }
    return arr;
  }, [filtered, sortBy, statsMap, rateOf]);

  const clearFilters = () => {
    setSelectedCategories(new Set());
    setSelectedDifficulties(new Set());
    setMinRate("0");
    setMaxRate("100");
    setSearch("");
  };

  // ---- Seleção de questões ----
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredIds = useMemo(() => filtered.map((q) => q.id), [filtered]);
  const allVisibleSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id));

  const markAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        // Já estão todas marcadas → desmarca as visíveis
        for (const id of filteredIds) next.delete(id);
      } else {
        for (const id of filteredIds) next.add(id);
      }
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setDiffMenuOpen(false);
  };

  // ---- Mudar dificuldade em lote ----
  const changeDifficulty = async (difficulty: string) => {
    if (selectedIds.size === 0) return;
    setBulkSaving(true);
    setBulkError(null);
    const ids = [...selectedIds];
    try {
      const res = await apiFetch("/api/questions/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, difficulty }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBulkError(json.error ?? "Falha ao alterar dificuldade.");
        return;
      }
      const idSet = new Set(ids);
      setQuestions((prev) =>
        prev.map((q) => (idSet.has(q.id) ? { ...q, difficulty } : q))
      );
      clearSelection(); // já fecha o menu de dificuldade
    } catch (e) {
      setBulkError(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setBulkSaving(false);
    }
  };

  // ---- Apagar questões selecionadas ----
  const deleteSelected = async () => {
    if (selectedIds.size === 0) return;
    const n = selectedIds.size;
    if (
      !confirm(
        `Apagar ${n} questão${n === 1 ? "" : "ões"} selecionada${n === 1 ? "" : "s"}? ` +
          "Isso remove a questão, suas estatísticas e seus logs do banco. Esta ação não pode ser desfeita."
      )
    )
      return;

    setBulkSaving(true);
    setBulkError(null);
    const ids = [...selectedIds];
    try {
      const res = await apiFetch("/api/questions/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", ids }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBulkError(json.error ?? "Falha ao apagar.");
        return;
      }
      const idSet = new Set(ids);
      setQuestions((prev) => prev.filter((q) => !idSet.has(q.id)));
      clearSelection();
    } catch (e) {
      setBulkError(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setBulkSaving(false);
    }
  };

  // ---- Limpar estatísticas das questões selecionadas ----
  const clearStatsSelected = async () => {
    if (selectedIds.size === 0) return;
    const n = selectedIds.size;
    if (
      !confirm(
        `Limpar as estatísticas de ${n} questão${n === 1 ? "" : "ões"} selecionada${n === 1 ? "" : "s"}? ` +
          "A taxa de acerto e os votos por alternativa voltam a zero. (Os logs do Histórico de Partidas não são afetados.)"
      )
    )
      return;

    setBulkSaving(true);
    setBulkError(null);
    const ids = [...selectedIds];
    try {
      const res = await apiFetch("/api/questions/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear_stats", ids }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBulkError(json.error ?? "Falha ao limpar estatísticas.");
        return;
      }
      const idSet = new Set(ids);
      setStatsMap((prev) => {
        const next = { ...prev };
        for (const id of idSet) delete next[id];
        return next;
      });
      clearSelection();
    } catch (e) {
      setBulkError(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setBulkSaving(false);
    }
  };

  // ---- Edição ----
  const openEdit = (q: Question) => {
    setEditing(q);
    setSaveError(null);
    setForm({
      question: q.question,
      answer_a: q.answer_a,
      answer_b: q.answer_b,
      answer_c: q.answer_c,
      answer_d: q.answer_d,
      correct: q.correct,
      explanation: q.explanation ?? "",
      category: q.category ?? "",
      subcategory: q.subcategory ?? "",
      subcategory_class: q.subcategory_class ?? "",
      difficulty: q.difficulty ?? "",
      source_id: q.source_id ?? "",
    });
  };

  const closeEdit = () => {
    setEditing(null);
    setForm(null);
    setSaveError(null);
  };

  const saveEdit = async () => {
    if (!editing || !form) return;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await apiFetch(`/api/questions/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveError(json.error ?? "Falha ao salvar.");
        return;
      }
      // Usa o registro retornado pelo Supabase para manter todos os campos sincronizados.
      setQuestions((prev) =>
        prev.map((q) => (q.id === editing.id ? (json.question as Question) : q))
      );
      closeEdit();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Database size={22} className="text-orange-400" /> Banco de Questões
          </h1>
          <p className="text-gray-400 mt-1">
            Filtre as questões por categoria, dificuldade e faixa de taxa de acerto
          </p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 transition-colors text-sm"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Atualizar
        </button>
      </div>

      {/* Filtros — duas colunas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* Coluna 1 — Categorias */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">Categorias</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setSelectedCategories(allCategoriesSelected ? new Set() : new Set(categories))
                }
                disabled={categories.length === 0}
                className="text-xs text-orange-400 hover:text-orange-300 disabled:opacity-40"
              >
                {allCategoriesSelected ? "Desmarcar todas" : "Marcar todas"}
              </button>
              {selectedCategories.size > 0 && !allCategoriesSelected && (
                <button
                  onClick={() => setSelectedCategories(new Set())}
                  className="text-xs text-gray-500 hover:text-gray-300"
                >
                  limpar
                </button>
              )}
            </div>
          </div>
          {categories.length === 0 ? (
            <p className="text-xs text-gray-600">Nenhuma categoria cadastrada.</p>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {categories.map((cat) => {
                const checked = selectedCategories.has(cat);
                const count = questions.filter((q) => q.category === cat).length;
                return (
                  <label
                    key={cat}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-sm transition-colors ${
                      checked ? "bg-orange-500/15 text-orange-300" : "text-gray-300 hover:bg-gray-800"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(selectedCategories, cat, setSelectedCategories)}
                      className="accent-orange-500 w-4 h-4"
                    />
                    <span className="flex-1">{cat}</span>
                    <span className="text-xs text-gray-500">{count}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Coluna 2 — Dificuldades + faixa de porcentagem */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">Dificuldades</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setSelectedDifficulties(
                    allDifficultiesSelected ? new Set() : new Set(DIFFICULTIES.map((d) => d.value))
                  )
                }
                className="text-xs text-orange-400 hover:text-orange-300"
              >
                {allDifficultiesSelected ? "Desmarcar todas" : "Marcar todas"}
              </button>
              {selectedDifficulties.size > 0 && !allDifficultiesSelected && (
                <button
                  onClick={() => setSelectedDifficulties(new Set())}
                  className="text-xs text-gray-500 hover:text-gray-300"
                >
                  limpar
                </button>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            {DIFFICULTIES.map((d) => {
              const checked = selectedDifficulties.has(d.value);
              return (
                <label
                  key={d.value}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-sm transition-colors ${
                    checked ? "bg-orange-500/15" : "hover:bg-gray-800"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(selectedDifficulties, d.value, setSelectedDifficulties)}
                    className="accent-orange-500 w-4 h-4"
                  />
                  <span className={checked ? d.className : "text-gray-300"}>{d.label}</span>
                </label>
              );
            })}
          </div>

          {/* Faixa de taxa de acerto */}
          <div className="mt-5 pt-4 border-t border-gray-800">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">
              Taxa de acerto (%)
            </h3>
            <div className="flex items-end gap-4">
              <div className="flex-1">
                <label className="block text-xs text-gray-500 mb-1">Mínima</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={minRate}
                  onChange={(e) => setMinRate(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <span className="text-gray-600 pb-2">—</span>
              <div className="flex-1">
                <label className="block text-xs text-gray-500 mb-1">Máxima</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={maxRate}
                  onChange={(e) => setMaxRate(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>
            {min > max && (
              <p className="text-xs text-red-400 mt-2">A mínima não pode ser maior que a máxima.</p>
            )}
          </div>

          {/* Busca por palavra */}
          <div className="mt-5 pt-4 border-t border-gray-800">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">
              Buscar por palavra
            </h3>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Procurar na pergunta ou alternativas..."
                className="w-full bg-gray-800 border border-gray-700 rounded-lg pl-9 pr-9 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  title="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-gray-500 hover:text-gray-300"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Barra de ações */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p className="text-sm text-gray-400">
          {loading ? "Carregando..." : `${filtered.length} de ${questions.length} questões`}
          {selectedIds.size > 0 && (
            <span className="text-orange-400 font-medium"> · {selectedIds.size} selecionada{selectedIds.size === 1 ? "" : "s"}</span>
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {/* Ações de seleção (só aparecem com questões marcadas) */}
          {selectedIds.size > 0 && (
            <>
              <div className="relative">
                <button
                  onClick={() => setDiffMenuOpen((o) => !o)}
                  disabled={bulkSaving}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-orange-500/15 text-orange-300 hover:bg-orange-500/25 transition-colors disabled:opacity-50"
                >
                  {bulkSaving ? (
                    <RefreshCw size={13} className="animate-spin" />
                  ) : (
                    <SlidersHorizontal size={13} />
                  )}
                  Mudar dificuldade
                  <ChevronDown size={13} />
                </button>
                {diffMenuOpen && !bulkSaving && (
                  <>
                  <div className="fixed inset-0 z-10" onClick={() => setDiffMenuOpen(false)} />
                  <div className="absolute right-0 mt-1 z-20 w-44 bg-gray-900 border border-gray-700 rounded-lg shadow-xl py-1">
                    <p className="px-3 py-1.5 text-[11px] text-gray-500 uppercase tracking-wide">
                      Aplicar às {selectedIds.size} selecionada{selectedIds.size === 1 ? "" : "s"}
                    </p>
                    {DIFFICULTIES.map((d) => (
                      <button
                        key={d.value}
                        onClick={() => changeDifficulty(d.value)}
                        className="flex items-center w-full text-left px-3 py-2 text-sm hover:bg-gray-800 transition-colors"
                      >
                        <span className={d.className}>{d.label}</span>
                      </button>
                    ))}
                  </div>
                  </>
                )}
              </div>

              <button
                onClick={clearStatsSelected}
                disabled={bulkSaving}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-800 text-yellow-300 hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                <Eraser size={13} />
                Limpar estatísticas
              </button>

              <button
                onClick={deleteSelected}
                disabled={bulkSaving}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/15 text-red-300 hover:bg-red-500/25 transition-colors disabled:opacity-50"
              >
                <Trash2 size={13} />
                Apagar
              </button>

              <button
                onClick={clearSelection}
                className="px-3 py-1.5 rounded-lg text-xs text-gray-400 hover:bg-gray-800 hover:text-gray-200 transition-colors"
              >
                Limpar seleção
              </button>
            </>
          )}

          {/* Ordenação */}
          <div className="relative">
            <button
              onClick={() => setSortMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-800 text-gray-300 hover:bg-gray-700 transition-colors"
            >
              <ArrowDownUp size={13} />
              {sortBy ? sortLabel[sortBy] : "Ordenar"}
              <ChevronDown size={13} />
            </button>
            {sortMenuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setSortMenuOpen(false)} />
                <div className="absolute right-0 mt-1 z-20 w-52 bg-gray-900 border border-gray-700 rounded-lg shadow-xl py-1">
                  {SORT_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      onClick={() => {
                        setSortBy(o.value);
                        setSortMenuOpen(false);
                      }}
                      className={`flex items-center w-full text-left px-3 py-2 text-sm hover:bg-gray-800 transition-colors ${
                        sortBy === o.value ? "text-orange-400" : "text-gray-300"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                  {sortBy && (
                    <>
                      <div className="my-1 border-t border-gray-800" />
                      <button
                        onClick={() => {
                          setSortBy("");
                          setSortMenuOpen(false);
                        }}
                        className="flex items-center w-full text-left px-3 py-2 text-sm text-gray-500 hover:bg-gray-800 transition-colors"
                      >
                        Sem ordenação
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Marcar todas as visíveis */}
          <button
            onClick={markAllVisible}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-800 text-gray-300 hover:bg-gray-700 transition-colors disabled:opacity-40"
          >
            <ListChecks size={13} />
            {allVisibleSelected ? "Desmarcar todas" : "Marcar todas"}
          </button>

          <button
            onClick={clearFilters}
            className="px-3 py-1.5 rounded-lg text-xs text-gray-400 hover:bg-gray-800 hover:text-gray-200 transition-colors"
          >
            Limpar filtros
          </button>
        </div>
      </div>

      {bulkError && <p className="text-sm text-red-400 mb-3">{bulkError}</p>}

      {loading ? (
        <div className="flex items-center gap-2 text-gray-400 py-12 justify-center">
          <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          Carregando...
        </div>
      ) : selectedCategories.size === 0 || selectedDifficulties.size === 0 ? (
        <div className="text-center text-gray-500 py-16">
          Selecione ao menos uma <span className="text-gray-300">categoria</span> e uma{" "}
          <span className="text-gray-300">dificuldade</span> para ver as questões.
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-gray-500 py-16">
          Nenhuma questão dentro dos filtros selecionados.
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((q) => {
            const s = statsMap[q.id];
            const total = s?.total ?? 0;
            const votes = s?.votes ?? {};
            const rate = rateOf(q.id);
            const isSelected = selectedIds.has(q.id);
            const answers: Record<string, string> = {
              a: q.answer_a,
              b: q.answer_b,
              c: q.answer_c,
              d: q.answer_d,
            };
            return (
              <div
                key={q.id}
                className={`bg-gray-900 border rounded-2xl p-5 transition-colors ${
                  isSelected ? "border-orange-500/70 ring-1 ring-orange-500/40" : "border-gray-800"
                }`}
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(q.id)}
                      title="Selecionar questão"
                      className="accent-orange-500 w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
                    />
                    <p className="text-white font-semibold text-sm leading-snug">{q.question}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 justify-end">
                    {q.category && (
                      <span className="text-xs px-2 py-1 rounded-full bg-blue-500/15 text-blue-400">
                        {q.category}
                      </span>
                    )}
                    {q.subcategory && (
                      <span className="text-xs px-2 py-1 rounded-full bg-indigo-500/15 text-indigo-400">
                        {q.subcategory}{q.subcategory_class ? ` · ${q.subcategory_class}` : ""}
                      </span>
                    )}
                    {q.difficulty && (
                      <span className="text-xs px-2 py-1 rounded-full bg-gray-800 text-gray-300">
                        {difficultyLabel[q.difficulty] ?? q.difficulty}
                      </span>
                    )}
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        rate === null ? "bg-gray-800 text-gray-500" : "bg-green-500/15 text-green-400"
                      }`}
                    >
                      {rate === null ? "sem respostas" : `${rate}% acerto`}
                    </span>
                    <button
                      onClick={() => openEdit(q)}
                      title="Editar questão"
                      className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-700 hover:text-orange-400 transition-colors"
                    >
                      <Pencil size={15} />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {letters.map((letter) => {
                    const isCorrect = letter === q.correct;
                    const count = votes[letter] ?? 0;
                    const p = pct(count, total);
                    return (
                      <div key={letter} className="flex items-center gap-2 text-xs">
                        <span
                          className={`w-5 font-black uppercase ${
                            isCorrect ? "text-green-400" : "text-gray-500"
                          }`}
                        >
                          {letter})
                        </span>
                        <span
                          className={`flex-1 min-w-0 ${isCorrect ? "text-green-300" : "text-gray-400"}`}
                        >
                          {answers[letter]}
                        </span>
                        {isCorrect && <CheckCircle size={13} className="text-green-400 shrink-0" />}
                        {/* Barra de porcentagem de respostas */}
                        <div className="w-24 h-3 bg-gray-800 rounded-full overflow-hidden shrink-0">
                          <div
                            className={`h-full rounded-full ${isCorrect ? "bg-green-500" : "bg-gray-600"}`}
                            style={{ width: `${p}%` }}
                          />
                        </div>
                        <span
                          className={`w-9 text-right font-bold ${
                            isCorrect ? "text-green-400" : "text-gray-500"
                          }`}
                        >
                          {p}%
                        </span>
                        <span className="w-6 text-right text-gray-600">{count}</span>
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="mt-3 rounded-lg border border-gray-800 bg-gray-950/50 px-3 py-2">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
                      Explicação
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-300">{q.explanation}</p>
                  </div>
                )}

                <p className="text-[11px] text-gray-500 mt-3">
                  {total > 0
                    ? `${total} resposta${total === 1 ? "" : "s"} registrada${total === 1 ? "" : "s"}`
                    : "Nenhuma resposta registrada ainda"}
                  {q.source_id ? ` · Fonte: ${q.source_id}` : ""}
                  {q.created_at
                    ? ` · Criada em ${new Intl.DateTimeFormat("pt-BR").format(new Date(q.created_at))}`
                    : ""}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de edição */}
      {editing && form && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={closeEdit}
        >
          <div
            className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white">Editar questão</h2>
              <button
                onClick={closeEdit}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-gray-500 mb-4">
              As alterações são gravadas no banco e passam a valer para os jogadores.
            </p>

            <label className="block text-xs text-gray-400 mb-1">Pergunta</label>
            <textarea
              value={form.question}
              onChange={(e) => setForm({ ...form, question: e.target.value })}
              rows={3}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white mb-4 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />

            {letters.map((letter) => {
              const key = `answer_${letter}` as keyof EditForm;
              const isCorrect = form.correct === letter;
              return (
                <div key={letter} className="mb-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-gray-400 uppercase font-bold">
                      Alternativa {letter}
                    </label>
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer text-gray-400">
                      <input
                        type="radio"
                        name="correct"
                        checked={isCorrect}
                        onChange={() => setForm({ ...form, correct: letter })}
                        className="accent-green-500"
                      />
                      correta
                    </label>
                  </div>
                  <input
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className={`w-full bg-gray-800 border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 ${
                      isCorrect
                        ? "border-green-600 focus:ring-green-500"
                        : "border-gray-700 focus:ring-orange-500"
                    }`}
                  />
                </div>
              );
            })}

            <div className="mt-4">
              <label className="block text-xs text-gray-400 mb-1">Explicação</label>
              <textarea
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                rows={3}
                placeholder="Explique por que a alternativa está correta"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Categoria</label>
                <input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  list="question-categories"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <datalist id="question-categories">
                  {categories.map((category) => (
                    <option key={category} value={category} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Dificuldade</label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="">Sem dificuldade</option>
                  {DIFFICULTIES.map((difficulty) => (
                    <option key={difficulty.value} value={difficulty.value}>
                      {difficulty.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Subcategoria</label>
                <input
                  value={form.subcategory}
                  onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
                  placeholder="Ex: Continentes e oceanos"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Classe</label>
                <input
                  value={form.subcategory_class}
                  onChange={(e) => setForm({ ...form, subcategory_class: e.target.value })}
                  placeholder="Ex: A"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-gray-400 mb-1">ID da fonte</label>
                <input
                  value={form.source_id}
                  onChange={(e) => setForm({ ...form, source_id: e.target.value })}
                  placeholder="Identificador da origem da questão"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            {saveError && <p className="text-sm text-red-400 mt-2">{saveError}</p>}

            <div className="flex items-center justify-end gap-2 mt-5">
              <button
                onClick={closeEdit}
                className="px-4 py-2 rounded-lg text-sm text-gray-300 hover:bg-gray-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={saveEdit}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-orange-500 text-white hover:bg-orange-600 transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
