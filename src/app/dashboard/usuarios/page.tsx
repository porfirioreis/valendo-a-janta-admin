"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Search, Ban, Trash2, CheckCircle } from "lucide-react";

interface AppUser {
  id: string;
  display_name: string;
  email: string;
  created_at: string;
  banned: boolean;
  games_played: number;
}

export default function UsuariosPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [filtered, setFiltered] = useState<AppUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchUsers() {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      setUsers(data ?? []);
      setFiltered(data ?? []);
      setLoading(false);
    }
    fetchUsers();
  }, []);

  useEffect(() => {
    const term = search.toLowerCase();
    setFiltered(users.filter((u) =>
      u.display_name?.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term)
    ));
  }, [search, users]);

  const toggleBan = async (user: AppUser) => {
    await supabase.from("profiles").update({ banned: !user.banned }).eq("id", user.id);
    setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, banned: !u.banned } : u));
  };

  const deleteUser = async (userId: string) => {
    if (!confirm("Tem certeza que deseja excluir este usuário?")) return;
    await supabase.from("profiles").delete().eq("id", userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Usuários</h1>
        <p className="text-gray-400 mt-1">Gerencie os jogadores do app</p>
      </div>

      <div className="relative mb-6">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou e-mail..."
          className="w-full max-w-sm bg-gray-900 border border-gray-800 rounded-lg pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Usuário</th>
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Partidas</th>
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Cadastro</th>
              <th className="text-left px-6 py-3 text-gray-400 font-medium">Status</th>
              <th className="text-right px-6 py-3 text-gray-400 font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">Carregando...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                {users.length === 0 ? "Nenhum usuário cadastrado ainda." : "Nenhum resultado encontrado."}
              </td></tr>
            ) : (
              filtered.map((user) => (
                <tr key={user.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-medium text-white">{user.display_name || "Sem nome"}</p>
                      <p className="text-gray-500 text-xs">{user.email}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-300">{user.games_played ?? 0}</td>
                  <td className="px-6 py-4 text-gray-400 text-xs">
                    {new Date(user.created_at).toLocaleDateString("pt-BR")}
                  </td>
                  <td className="px-6 py-4">
                    {user.banned ? (
                      <span className="inline-flex items-center gap-1 text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded-full">
                        <Ban size={12} /> Banido
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs bg-green-500/20 text-green-400 px-2 py-1 rounded-full">
                        <CheckCircle size={12} /> Ativo
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => toggleBan(user)} title={user.banned ? "Desbanir" : "Banir"}
                        className="p-2 rounded-lg text-gray-400 hover:bg-gray-700 hover:text-orange-400 transition-colors">
                        <Ban size={16} />
                      </button>
                      <button onClick={() => deleteUser(user.id)} title="Excluir"
                        className="p-2 rounded-lg text-gray-400 hover:bg-gray-700 hover:text-red-400 transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
