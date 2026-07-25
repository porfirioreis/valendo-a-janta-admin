"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { RefreshCw, CheckCircle, XCircle } from "lucide-react";

interface QuestionLog {
  id: number;
  question_id: string;
  question_text: string;
  voted_letter: string;
  correct_letter: string;
  is_correct: boolean;
  game_mode: string;
  created_at: string;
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

const letters = ["a", "b", "c", "d"];

function pct(n: number, total: number) {
  return total === 0 ? 0 : Math.round((n / total) * 100);
}

export default function LogQuestoesPage() {
  const [logs, setLogs] = useState<QuestionLog[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, QuestionStats>>({});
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

    const ids = [...new Set(list.map((l) => l.question_id))];
    if (ids.length > 0) {
      const { data: statsData } = await supabase
        .from("question_stats")
        .select("question_id, total, correct, votes")
        .in("question_id", ids);

      const map: Record<string, QuestionStats> = {};
      for (const s of statsData ?? []) {
        map[s.question_id] = {
          total: s.total,
          correct: s.correct,
          votes: (s.votes as Record<string, number>) ?? {},
        };
      }
      setStatsMap(map);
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
            const total = stats?.total ?? 0;
            const correct = stats?.correct ?? 0;
            const votes = stats?.votes ?? {};

            return (
              <div key={log.id} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                {/* Cabeçalho */}
                <div className="flex items-start justify-between gap-4 mb-3">
                  <p className="text-white font-semibold text-sm leading-snug flex-1">
                    {log.question_text}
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

                {/* Estatísticas acumuladas */}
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
                            <div className="flex-1 h-4 bg-gray-800 rounded-full overflow-hidden">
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
                  <p className="text-xs text-gray-600">Sem estatísticas acumuladas para esta questão.</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
