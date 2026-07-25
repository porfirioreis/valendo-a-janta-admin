"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Users, Gamepad2, Trophy, TrendingUp } from "lucide-react";

interface Stats {
  totalUsers: number;
  activeUsers: number;
  totalGames: number;
  gamesThisWeek: number;
}

function StatCard({ title, value, icon: Icon, color }: {
  title: string;
  value: number;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-400">{title}</p>
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon size={18} />
        </div>
      </div>
      <p className="text-3xl font-bold text-white">{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats>({ totalUsers: 0, activeUsers: 0, totalGames: 0, gamesThisWeek: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

        // Usuários reais vêm do Supabase Auth (via API do admin)
        const res = await fetch("/api/users");
        const json = await res.json();
        const users: { lastSignIn: string | null }[] = json.users ?? [];
        const totalUsers = users.length;
        const activeUsers = users.filter(
          (u) => u.lastSignIn && new Date(u.lastSignIn).getTime() >= weekAgo
        ).length;

        // Partidas ainda vêm da tabela games
        const weekAgoIso = new Date(weekAgo).toISOString();
        const [{ count: totalGames }, { count: gamesThisWeek }] = await Promise.all([
          supabase.from("games").select("*", { count: "exact", head: true }),
          supabase.from("games").select("*", { count: "exact", head: true }).gte("created_at", weekAgoIso),
        ]);

        setStats({
          totalUsers,
          activeUsers,
          totalGames: totalGames ?? 0,
          gamesThisWeek: gamesThisWeek ?? 0,
        });
      } catch {
        // Falha ao carregar — mantém zeros
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-gray-400 mt-1">Visão geral do app</p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-gray-400">
          <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          Carregando dados...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total de Usuários" value={stats.totalUsers} icon={Users} color="bg-blue-500/20 text-blue-400" />
          <StatCard title="Usuários Ativos (7d)" value={stats.activeUsers} icon={TrendingUp} color="bg-green-500/20 text-green-400" />
          <StatCard title="Total de Partidas" value={stats.totalGames} icon={Gamepad2} color="bg-purple-500/20 text-purple-400" />
          <StatCard title="Partidas esta semana" value={stats.gamesThisWeek} icon={Trophy} color="bg-orange-500/20 text-orange-400" />
        </div>
      )}

      <div className="mt-8 bg-gray-900 border border-gray-800 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Começando</h2>
        <div className="space-y-3 text-sm text-gray-400">
          <div className="flex items-start gap-3">
            <span className="text-orange-400 font-bold">1.</span>
            <span>Crie o projeto no Supabase e copie a URL e a chave anon para o <code className="bg-gray-800 px-1.5 py-0.5 rounded text-orange-300">.env.local</code></span>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-orange-400 font-bold">2.</span>
            <span>Rode as migrations do banco de dados no Supabase SQL Editor</span>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-orange-400 font-bold">3.</span>
            <span>Faça deploy no Vercel conectando ao repositório do GitHub</span>
          </div>
        </div>
      </div>
    </div>
  );
}
