"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Clock, Users, Trophy } from "lucide-react";

interface Game {
  id: string;
  room_code: string;
  player_count: number;
  winner_name: string | null;
  status: "waiting" | "playing" | "finished";
  created_at: string;
}

const statusLabel: Record<Game["status"], { label: string; className: string }> = {
  waiting: { label: "Aguardando", className: "bg-yellow-500/20 text-yellow-400" },
  playing: { label: "Em andamento", className: "bg-blue-500/20 text-blue-400" },
  finished: { label: "Finalizada", className: "bg-gray-700 text-gray-400" },
};

export default function PartidasPage() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchGames() {
      const { data } = await supabase
        .from("games")
        .select("*")
        .order("created_at", { ascending: false });
      setGames(data ?? []);
      setLoading(false);
    }
    fetchGames();
  }, []);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Partidas</h1>
        <p className="text-gray-400 mt-1">Histórico e partidas em andamento</p>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Código da Sala</th>
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Jogadores</th>
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Vencedor</th>
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Data</th>
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">Carregando...</td></tr>
            ) : games.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">Nenhuma partida registrada ainda.</td></tr>
            ) : (
              games.map((game) => {
                const st = statusLabel[game.status] ?? statusLabel.finished;
                return (
                  <tr key={game.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                    <td className="px-6 py-4 font-mono text-orange-400 font-bold">{game.room_code}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-gray-300">
                        <Users size={14} className="text-gray-500" />
                        {game.player_count ?? 0}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {game.winner_name ? (
                        <div className="flex items-center gap-1.5 text-yellow-400">
                          <Trophy size={14} /> {game.winner_name}
                        </div>
                      ) : (
                        <span className="text-gray-600">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-400 text-xs">
                      {new Date(game.created_at).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${st.className}`}>
                        <Clock size={12} /> {st.label}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
