alter table public.codigos
  add column if not exists activado_en timestamptz,
  add column if not exists ultimo_uso_en timestamptz,
  add column if not exists usos integer not null default 0;

update public.codigos
   set activado_en = coalesce(activado_en, usado_en, now()),
       ultimo_uso_en = coalesce(ultimo_uso_en, usado_en),
       usos = case when usado and usos = 0 then 1 else usos end,
       expira_en = coalesce(
         sesion_expira,
         usado_en + make_interval(days => duracion_dias),
         expira_en,
         now() + make_interval(days => duracion_dias)
       )
 where usado = true;

create index if not exists sesiones_codigo_idx on public.sesiones (codigo_id);

create or replace function public.canjear_codigo(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo public.codigos%rowtype;
  v_token  uuid;
  v_expira timestamptz;
  v_recetas jsonb;
begin
  if p_codigo is null or length(trim(p_codigo)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Ingresa un código válido.');
  end if;

  select *
    into v_codigo
    from public.codigos
   where codigo = upper(trim(p_codigo))
   for update;

  if not found or v_codigo.revocado then
    return jsonb_build_object('ok', false, 'error', 'Código inválido, caducado o revocado.');
  end if;

  if v_codigo.activado_en is null then
    if v_codigo.expira_en is not null and v_codigo.expira_en <= now() then
      return jsonb_build_object('ok', false, 'error', 'Código inválido, caducado o revocado.');
    end if;

    v_expira := now() + make_interval(days => v_codigo.duracion_dias);

    update public.codigos
       set activado_en = now(),
           usado = true,
           usado_en = coalesce(usado_en, now()),
           expira_en = v_expira,
           sesion_expira = v_expira,
           ultimo_uso_en = now(),
           usos = usos + 1
     where id = v_codigo.id
    returning * into v_codigo;
  else
    if v_codigo.expira_en is null then
      v_expira := v_codigo.activado_en + make_interval(days => v_codigo.duracion_dias);
      update public.codigos
         set expira_en = v_expira,
             sesion_expira = v_expira
       where id = v_codigo.id
      returning * into v_codigo;
    end if;

    if v_codigo.expira_en <= now() then
      return jsonb_build_object('ok', false, 'error', 'Código inválido, caducado o revocado.');
    end if;

    v_expira := v_codigo.expira_en;

    update public.codigos
       set ultimo_uso_en = now(),
           sesion_expira = v_expira,
           usos = usos + 1
     where id = v_codigo.id
    returning * into v_codigo;
  end if;

  insert into public.sesiones (codigo_id, expira_en)
  values (v_codigo.id, v_expira)
  returning token into v_token;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.orden, r.id), '[]'::jsonb)
    into v_recetas
    from public.recetas r
   where r.activo = true;

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'expira', v_expira,
    'duracion_dias', v_codigo.duracion_dias,
    'usos', v_codigo.usos,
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
     and c.expira_en is not null
     and c.expira_en > now()
   limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Sesión expirada. Si tu código aún es válido, vuelve a ingresarlo.');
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
    null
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
          c.duracion_dias,
          c.activado_en,
          c.ultimo_uso_en,
          c.usos,
          c.expira_en,
          c.sesion_expira,
          c.usado,
          c.usado_en,
          c.revocado,
          c.revocado_en,
          case
            when c.revocado then 'revocado'
            when c.expira_en is not null and c.expira_en <= now() then 'caducado'
            when c.activado_en is not null then 'activo'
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
