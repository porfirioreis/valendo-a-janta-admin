-- Tabela de categorias — fonte única, lida em tempo real pelo painel admin.
-- Rode UMA VEZ no Supabase → SQL Editor.
--
-- Depois de criar, o painel admin passa a listar TODAS as categorias daqui
-- (inclusive as que ainda não têm nenhuma questão).

create table if not exists public.categorias (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null unique,
  icon       text,
  ordem      int  not null default 0,
  created_at timestamptz not null default now()
);

-- Popula com as 12 categorias do app (idempotente).
insert into public.categorias (nome, icon, ordem) values
  ('Conhecimentos Gerais',    '/icones/categorias/conhecimentos-gerais.svg',  1),
  ('História',                '/icones/categorias/historia.svg',              2),
  ('Geografia',               '/icones/categorias/geografia.svg',             3),
  ('Ciências',                '/icones/categorias/ciencias.svg',              4),
  ('Matemática',              '/icones/categorias/matematica.svg',            5),
  ('Linguagens',              '/icones/categorias/linguagens.svg',            6),
  ('Artes e Entretenimento',  '/icones/categorias/artes.svg',                 7),
  ('Esportes',                '/icones/categorias/esportes.svg',              8),
  ('Tecnologia',              '/icones/categorias/tecnologia.svg',            9),
  ('Atualidades',             '/icones/categorias/atualidades.svg',          10),
  ('Infantil',                '/icones/categorias/infantil.svg',             11),
  ('Bíblico',                 '/icones/categorias/biblico.svg',              12)
on conflict (nome) do nothing;

-- RLS: qualquer um pode ler; escrita fica para a service_role (bypassa RLS).
alter table public.categorias enable row level security;

drop policy if exists "categorias_select_all" on public.categorias;
create policy "categorias_select_all"
  on public.categorias for select
  using (true);
