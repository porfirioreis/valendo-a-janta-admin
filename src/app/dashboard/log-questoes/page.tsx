"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { RefreshCw, CheckCircle, XCircle, User } from "lucide-react";

interface QuestionLog {
  id: number;
  question_id: string;
  question_text: string;
  voted_letter: string;
  correct_letter: string;
  is_correct: boolean;
  game_mode: string;
  created_at: string;
  // Opcionais — só aparecem se/quando o app passar a gravá-los no log
  user_id?: string | null;
  user_name?: string | null;
}

interface QuestionInfo {
  question: string;
  answers: Record<string, string>;
  category: string | null;
  difficulty: string | null;
}

interface QuestionStats {
  total: number;
  correct: number;
  votes: Record<string, number>;
}

const modeLabel: Record<string, string> = {
  solo: "Solo",
  equipe: "Equipe",
  equipe2: "Equipe 2",
};

const difficultyLabel: Record<string, { label: string; className: string }> = {
  muito_facil: { label: "Muito fácil", className: "bg-green-500/15 text-green-400" },
  facil: { label: "Fácil", className: "bg-emerald-500/15 text-emerald-400" },
  media: { label: "Média", className: "bg-yellow-500/15 text-yellow-400" },
  dificil: { label: "Difícil", className: "bg-orange-500/15 text-orange-400" },
  muito_dificil: { label: "Muito difícil", className: "bg-red-500/15 text-red-400" },
};

const letters = ["a", "b", "c", "d"];

function pct(n: number, total: number) {
  return total === 0 ? 0 : Math.round((n / total) * 100);
}

export default function LogQuestoesPage() {
  const [logs, setLogs] = useState<QuestionLog[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, QuestionStats>>({});
  const [infoMap, setInfoMap] = useState<Record<string, QuestionInfo>>({});
  // Quantidade de vezes que a questão foi respondida ATÉ AQUELE log (inclusive),
  // em ordem cronológica sobre todo o histórico. Chave = id do log.
  const [answeredCount, setAnsweredCount] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);

    const { data: logsData } = await supabase
      .from("question_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    const list = (logsData ?? []) as QuestionLog[];
    setLogs(list);

    // --- Contagem cumulativa "até aquele momento" ---
    // Busca todos os logs (só id + question_id), em ordem cronológica, e monta
    // um contador incremental por questão. Assim, se uma questão aparece 3x,
    // cada ocorrência mostra 1 a mais que a anterior.
    const { data: allLogs } = await supabase
      .from("question_logs")
      .select("id, question_id")
      .order("id", { ascending: true })
      .limit(100000);

    const running: Record<string, number> = {};
    const countByLogId: Record<number, number> = {};
    for (const row of allLogs ?? []) {
      running[row.question_id] = (running[row.question_id] ?? 0) + 1;
      countByLogId[row.id] = running[row.question_id];
    }
    setAnsweredCount(countByLogId);

    const ids = [...new Set(list.map((l) => l.question_id))];
    if (ids.length > 0) {
      // Estatísticas acumuladas (barras)
      const { data: statsData } = await supabase
        .from("question_stats")
        .select("question_id, total, correct, votes")
        .in("question_id", ids);

      const sMap: Record<string, QuestionStats> = {};
      for (const s of statsData ?? []) {
        sMap[s.question_id] = {
          total: s.total,
          correct: s.correct,
          votes: (s.votes as Record<string, number>) ?? {},
        };
      }
      setStatsMap(sMap);

      // Infos da questão: alternativas, categoria e dificuldade
      const { data: qData } = await supabase
        .from("questions")
        .select("id, question, answer_a, answer_b, answer_c, answer_d, category, difficulty")
        .in("id", ids);

      const iMap: Record<string, QuestionInfo> = {};
      for (const q of qData ?? []) {
        iMap[q.id] = {
          question: q.question,
          answers: {
            a: q.answer_a,
            b: q.answer_b,
            c: q.answer_c,
            d: q.answer_d,
          },
          category: q.category ?? null,
          difficulty: q.difficulty ?? null,
        };
      }
      setInfoMap(iMap);
    }

    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">LOG de Questões</h1>
          <p className="text-gray-400 mt-1">Últimos 50 votos com estatísticas acumuladas</p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 transition-colors text-sm"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Atualizar
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-gray-400 py-12 justify-center">
          <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          Carregando...
        </div>
      ) : logs.length === 0 ? (
        <div className="text-center text-gray-500 py-16">Nenhum voto registrado ainda.</div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const stats = statsMap[log.question_id];
            const info = infoMap[log.question_id];
            const total = stats?.total ?? 0;
            const correct = stats?.correct ?? 0;
            const votes = stats?.votes ?? {};
            const answers = info?.answers ?? {};
            const timesAnswered = answeredCount[log.id] ?? 0;
            const diff = info?.difficulty ? difficultyLabel[info.difficulty] : null;

            return (
              <div key={log.id} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                {/* Cabeçalho */}
                <div className="flex items-start justify-between gap-4 mb-3">
                  <p className="text-white font-semibold text-sm leading-snug flex-1">
                    {info?.question ?? log.question_text}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs px-2 py-1 rounded-full bg-gray-800 text-gray-400">
                      {modeLabel[log.game_mode] ?? log.game_mode}
                    </span>
                    <span className="text-xs text-gray-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString("pt-BR")}
                    </span>
                  </div>
                </div>

                {/* Categoria, dificuldade e nº de vezes respondida */}
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {info?.category && (
                    <span className="text-xs px-2 py-1 rounded-full bg-blue-500/15 text-blue-400">
                      {info.category}
                    </span>
                  )}
                  {diff ? (
                    <span className={`text-xs px-2 py-1 rounded-full ${diff.className}`}>
                      {diff.label}
                    </span>
                  ) : info?.difficulty ? (
                    <span className="text-xs px-2 py-1 rounded-full bg-gray-800 text-gray-400">
                      {info.difficulty}
                    </span>
                  ) : null}
                  <span className="text-xs px-2 py-1 rounded-full bg-gray-800 text-gray-300">
                    Respondida {timesAnswered}ª vez
                  </span>
                </div>

                {/* Usuário que fez a jogada */}
                <div className="flex items-center gap-2 mb-4 text-xs">
                  <User size={14} className="text-gray-500" />
                  {log.user_name || log.user_id ? (
                    <>
                      <span className="text-gray-300 font-medium">
                        {log.user_name ?? "(sem nome)"}
                      </span>
                      {log.user_id && (
                        <span className="text-gray-600 font-mono">ID: {log.user_id}</span>
                      )}
                    </>
                  ) : (
                    <span className="text-gray-600 italic">
                      Usuário não registrado neste log
                    </span>
                  )}
                </div>

                {/* Voto do usuário */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">Votou:</span>
                    <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-black ${
                      log.is_correct ? "bg-green-500/20 text-green-400 ring-1 ring-green-500" : "bg-red-500/20 text-red-400 ring-1 ring-red-500"
                    }`}>
                      {log.voted_letter.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">Correta:</span>
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-black bg-green-500/20 text-green-400 ring-1 ring-green-500">
                      {log.correct_letter.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 ml-1">
                    {log.is_correct
                      ? <><CheckCircle size={16} className="text-green-400" /><span className="text-xs text-green-400 font-bold">Acertou</span></>
                      : <><XCircle size={16} className="text-red-400" /><span className="text-xs text-red-400 font-bold">Errou</span></>
                    }
                  </div>
                </div>

                {/* Estatísticas acumuladas + alternativas */}
                {stats ? (
                  <>
                    <div className="flex gap-5 mb-3 text-center">
                      <div>
                        <p className="text-lg font-black text-white">{total}</p>
                        <p className="text-[11px] text-gray-400">Respostas totais</p>
                      </div>
                      <div>
                        <p className="text-lg font-black text-green-400">{pct(correct, total)}%</p>
                        <p className="text-[11px] text-gray-400">Taxa de acerto</p>
                      </div>
                      <div>
                        <p className="text-lg font-black text-white">{correct}</p>
                        <p className="text-[11px] text-gray-400">Acertos</p>
                      </div>
                      <div>
                        <p className="text-lg font-black text-red-400">{total - correct}</p>
                        <p className="text-[11px] text-gray-400">Erros</p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {letters.map((letter) => {
                        const count = votes[letter] ?? 0;
                        const p = pct(count, total);
                        const isCorrect = letter === log.correct_letter;
                        const isVoted = letter === log.voted_letter;
                        return (
                          <div key={letter} className="flex items-center gap-2">
                            <span className={`w-5 text-xs font-black uppercase ${isCorrect ? "text-green-400" : "text-gray-500"}`}>
                              {letter})
                            </span>
                            {answers[letter] && (
                              <span className={`flex-1 min-w-0 truncate text-xs ${isCorrect ? "text-green-300" : "text-gray-400"}`} title={answers[letter]}>
                                {answers[letter]}
                              </span>
                            )}
                            <div className="w-40 h-4 bg-gray-800 rounded-full overflow-hidden shrink-0">
                              <div
                                className={`h-full rounded-full ${isCorrect ? "bg-green-500" : "bg-gray-600"}`}
                                style={{ width: `${p}%` }}
                              />
                            </div>
                            <span className={`w-9 text-right text-xs font-bold ${isCorrect ? "text-green-400" : "text-gray-500"}`}>
                              {p}%
                            </span>
                            <span className="w-5 text-right text-xs text-gray-600">{count}</span>
                            {isVoted && (
                              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${isCorrect ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                                seu voto
                              </span>
                            )}
                            {!isVoted && <span className="w-[54px]" />}
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    {/* Sem estatísticas, mas ainda mostra as alternativas se houver */}
                    {Object.keys(answers).length > 0 && (
                      <div className="space-y-1.5 mb-2">
                        {letters.map((letter) => {
                          if (!answers[letter]) return null;
                          const isCorrect = letter === log.correct_letter;
                          return (
                            <div key={letter} className="flex items-center gap-2">
                              <span className={`w-5 text-xs font-black uppercase ${isCorrect ? "text-green-400" : "text-gray-500"}`}>
                                {letter})
                              </span>
                              <span className={`flex-1 text-xs ${isCorrect ? "text-green-300" : "text-gray-400"}`}>
                                {answers[letter]}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <p className="text-xs text-gray-600">Sem estatísticas acumuladas para esta questão.</p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
