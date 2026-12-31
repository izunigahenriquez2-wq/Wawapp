-- Pegar completo en Supabase > SQL Editor y ejecutar.
create table if not exists public.rooms (
  code text primary key check (code ~ '^[A-Z0-9]{4}([A-Z0-9]{4})?$'),
  state jsonb not null check (octet_length(state::text) < 20000),
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
-- Sin políticas: nadie puede listar ni tocar la tabla directamente.
alter table public.rooms enable row level security;
revoke all on public.rooms from anon, authenticated;

-- Solo se accede a una sala conociendo su código.
create or replace function public.create_room(p_code text, p_state jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.rooms (code, state) values (p_code, p_state) on conflict do nothing;
  return found;
end $$;

create or replace function public.get_room(p_code text)
returns table (state jsonb, version integer)
language sql security definer set search_path = '' as $$
  select r.state, r.version from public.rooms r where r.code = p_code;
$$;

-- Guarda solo si nadie cambió la sala desde que se leyó; si no, devuelve null.
create or replace function public.save_room(p_code text, p_state jsonb, p_version integer)
returns integer language sql security definer set search_path = '' as $$
  update public.rooms set state = p_state, version = version + 1, updated_at = now()
  where code = p_code and version = p_version returning version;
$$;

grant execute on function public.create_room(text, jsonb), public.get_room(text),
  public.save_room(text, jsonb, integer) to anon, authenticated;
