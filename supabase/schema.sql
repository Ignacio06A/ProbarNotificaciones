-- Ejecuta esto una vez en Supabase → SQL Editor.

create table if not exists public.contenido (
  id             int primary key default 1 check (id = 1),  -- una sola fila
  titulo         text not null,
  cuerpo         text not null,
  actualizado_en timestamptz not null default now()
);

insert into public.contenido (id, titulo, cuerpo)
values (1, 'Bienvenido', 'Este es el contenido inicial. Activa las notificaciones y vuelve cuando quieras.')
on conflict (id) do nothing;

create table if not exists public.suscripciones (
  endpoint  text primary key,
  p256dh    text not null,
  auth      text not null,
  creado_en timestamptz not null default now()
);

-- RLS activado y sin políticas: solo el servidor (service role key) puede leer o escribir.
alter table public.contenido     enable row level security;
alter table public.suscripciones enable row level security;
