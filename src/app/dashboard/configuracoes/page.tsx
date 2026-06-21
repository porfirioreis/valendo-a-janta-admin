"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Save } from "lucide-react";

export default function ConfiguracoesPage() {
  const [maxPlayers, setMaxPlayers] = useState("8");
  const [roundTime, setRoundTime] = useState("30");
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    async function loadConfig() {
      const { data } = await supabase.from("app_config").select("*").eq("id", 1).single();
      if (data) {
        setMaxPlayers(String(data.max_players ?? 8));
        setRoundTime(String(data.round_time_seconds ?? 30));
        setMaintenanceMode(data.maintenance_mode ?? false);
      }
    }
    loadConfig();
  }, []);

  const handleSave = async () => {
    const { error } = await supabase.from("app_config").upsert({
      id: 1,
      max_players: Number(maxPlayers),
      round_time_seconds: Number(roundTime),
      maintenance_mode: maintenanceMode,
    });
    if (error) {
      alert("Erro ao salvar. Verifique as credenciais do Supabase.");
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Configurações</h1>
        <p className="text-gray-400 mt-1">Parâmetros globais do app</p>
      </div>

      <div className="max-w-lg space-y-6">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-5">
          <h2 className="font-semibold text-white">Jogo</h2>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Máximo de jogadores por sala</label>
            <input
              type="number" min={2} max={20}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white w-32 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Tempo por rodada (segundos)</label>
            <input
              type="number" min={10} max={300}
              value={roundTime}
              onChange={(e) => setRoundTime(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white w-32 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
          <h2 className="font-semibold text-white mb-4">Sistema</h2>
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm text-gray-300">Modo manutenção</p>
              <p className="text-xs text-gray-500 mt-0.5">Impede novos acessos ao app</p>
            </div>
            <button
              onClick={() => setMaintenanceMode((v) => !v)}
              className={`relative w-11 h-6 rounded-full transition-colors ${maintenanceMode ? "bg-orange-500" : "bg-gray-700"}`}
            >
              <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${maintenanceMode ? "translate-x-5" : ""}`} />
            </button>
          </label>
        </div>

        <button
          onClick={handleSave}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-semibold px-6 py-2.5 rounded-lg transition-colors"
        >
          <Save size={16} />
          {saved ? "Salvo!" : "Salvar configurações"}
        </button>
      </div>
    </div>
  );
}
