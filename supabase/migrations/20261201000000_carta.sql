create table if not exists public.recetas (
  id           integer primary key,
  nombre       text not null,
  subtitulo    text,
  slogan       text,
  descripcion  text,
  imagen       text not null,
  ingredientes text[] not null default '{}',
  orden        integer not null default 0,
  activo       boolean not null default true,
  creado_en    timestamptz not null default now()
);

create table if not exists public.codigos (
  id            uuid primary key default gen_random_uuid(),
  codigo        text not null unique,
  cliente       text,
  telefono      text,
  creado_en     timestamptz not null default now(),
  expira_en     timestamptz,
  duracion_dias integer not null default 2,
  usado         boolean not null default false,
  usado_en      timestamptz,
  sesion_expira timestamptz,
  revocado      boolean not null default false,
  revocado_en   timestamptz,
  constraint duracion_dias_rango check (duracion_dias between 1 and 30)
);

create table if not exists public.sesiones (
  id         uuid primary key default gen_random_uuid(),
  codigo_id  uuid not null references public.codigos(id) on delete cascade,
  token      uuid not null unique default gen_random_uuid(),
  expira_en  timestamptz not null,
  creado_en  timestamptz not null default now()
);

create table if not exists public.admins (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);

create index if not exists codigos_codigo_idx on public.codigos (codigo);
create index if not exists codigos_estado_idx on public.codigos (revocado, usado, expira_en);
create index if not exists sesiones_token_idx on public.sesiones (token);
create index if not exists sesiones_expira_idx on public.sesiones (expira_en);

alter table public.recetas  enable row level security;
alter table public.codigos  enable row level security;
alter table public.sesiones enable row level security;
alter table public.admins   enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "admin lee codigos" on public.codigos;
create policy "admin lee codigos" on public.codigos
  for select to authenticated using (public.is_admin());

drop policy if exists "admin crea codigos" on public.codigos;
create policy "admin crea codigos" on public.codigos
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admin edita codigos" on public.codigos;
create policy "admin edita codigos" on public.codigos
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin borra codigos" on public.codigos;
create policy "admin borra codigos" on public.codigos
  for delete to authenticated using (public.is_admin());

drop policy if exists "admin lee sesiones" on public.sesiones;
create policy "admin lee sesiones" on public.sesiones
  for select to authenticated using (public.is_admin());

drop policy if exists "admin lee admins" on public.admins;
create policy "admin lee admins" on public.admins
  for select to authenticated using (public.is_admin());

drop policy if exists "admin lee recetas" on public.recetas;
create policy "admin lee recetas" on public.recetas
  for select to authenticated using (public.is_admin());

create or replace function public.canjear_codigo(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo  public.codigos%rowtype;
  v_token   uuid;
  v_recetas jsonb;
begin
  if p_codigo is null or length(trim(p_codigo)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Ingresa un código válido.');
  end if;

  update public.codigos c
     set usado = true,
         usado_en = now(),
         sesion_expira = now() + make_interval(days => c.duracion_dias)
   where c.codigo = upper(trim(p_codigo))
     and c.usado = false
     and c.revocado = false
     and (c.expira_en is null or c.expira_en > now())
  returning * into v_codigo;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Código inválido, ya usado, caducado o revocado.');
  end if;

  insert into public.sesiones (codigo_id, expira_en)
  values (v_codigo.id, v_codigo.sesion_expira)
  returning token into v_token;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.orden, r.id), '[]'::jsonb)
    into v_recetas
    from public.recetas r
   where r.activo = true;

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'expira', v_codigo.sesion_expira,
    'duracion_dias', v_codigo.duracion_dias,
    'recetas', v_recetas
  );
end;
$$;

revoke all on function public.canjear_codigo(text) from public;
grant execute on function public.canjear_codigo(text) to anon, authenticated;

create or replace function public.carta_con_token(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sesion  public.sesiones%rowtype;
  v_recetas jsonb;
begin
  select s.*
    into v_sesion
    from public.sesiones s
    join public.codigos c on c.id = s.codigo_id
   where s.token = p_token
     and s.expira_en > now()
     and c.revocado = false
   limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Sesión expirada. Solicita un nuevo código.');
  end if;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.orden, r.id), '[]'::jsonb)
    into v_recetas
    from public.recetas r
   where r.activo = true;

  return jsonb_build_object('ok', true, 'expira', v_sesion.expira_en, 'recetas', v_recetas);
end;
$$;

revoke all on function public.carta_con_token(uuid) from public;
grant execute on function public.carta_con_token(uuid) to anon, authenticated;

create or replace function public.ping()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ok', true,
    'recetas', (select count(*) from public.recetas),
    'hora', now()
  );
$$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

create or replace function public.admin_generar_codigo(
  p_cliente text default null,
  p_telefono text default null,
  p_duracion_dias integer default 2,
  p_expira_dias integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo text;
  v_row    public.codigos%rowtype;
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'No autorizado.');
  end if;

  if p_duracion_dias is null or p_duracion_dias < 1 or p_duracion_dias > 30 then
    return jsonb_build_object('ok', false, 'error', 'La duración debe estar entre 1 y 30 días.');
  end if;

  loop
    v_codigo := 'LA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    exit when not exists (select 1 from public.codigos where codigo = v_codigo);
  end loop;

  insert into public.codigos (codigo, cliente, telefono, duracion_dias, expira_en)
  values (
    v_codigo,
    nullif(trim(coalesce(p_cliente, '')), ''),
    nullif(trim(coalesce(p_telefono, '')), ''),
    p_duracion_dias,
    case
      when p_expira_dias is null then null
      else now() + make_interval(days => p_expira_dias)
    end
  )
  returning * into v_row;

  return jsonb_build_object('ok', true, 'codigo', to_jsonb(v_row));
end;
$$;

revoke all on function public.admin_generar_codigo(text, text, integer, integer) from public, anon;
grant execute on function public.admin_generar_codigo(text, text, integer, integer) to authenticated;

create or replace function public.admin_listar_codigos()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'No autorizado.');
  end if;

  return jsonb_build_object(
    'ok', true,
    'codigos', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.creado_en desc), '[]'::jsonb)
      from (
        select
          c.id,
          c.codigo,
          c.cliente,
          c.telefono,
          c.creado_en,
          c.expira_en,
          c.duracion_dias,
          c.usado,
          c.usado_en,
          c.sesion_expira,
          c.revocado,
          c.revocado_en,
          case
            when c.revocado then 'revocado'
            when c.usado then 'usado'
            when c.expira_en is not null and c.expira_en <= now() then 'caducado'
            else 'disponible'
          end as estado
        from public.codigos c
      ) x
    )
  );
end;
$$;

revoke all on function public.admin_listar_codigos() from public, anon;
grant execute on function public.admin_listar_codigos() to authenticated;

create or replace function public.admin_revocar_codigo(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'No autorizado.');
  end if;

  update public.codigos
     set revocado = true,
         revocado_en = now()
   where id = p_id
     and revocado = false;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Código no encontrado o ya revocado.');
  end if;

  update public.sesiones
     set expira_en = now()
   where codigo_id = p_id
     and expira_en > now();

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.admin_revocar_codigo(uuid) from public, anon;
grant execute on function public.admin_revocar_codigo(uuid) to authenticated;
