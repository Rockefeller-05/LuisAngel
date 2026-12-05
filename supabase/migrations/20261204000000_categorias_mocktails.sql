-- Categorías de la carta + mocktails (sin alcohol)
-- Las vitrinas públicas usan carta_previews(); las recetas completas siguen
-- protegidas por canjear_codigo() / carta_con_token().

alter table public.recetas
  add column if not exists categoria text not null default 'cocteles';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'recetas_categoria_check'
  ) then
    alter table public.recetas
      add constraint recetas_categoria_check
      check (categoria in ('cocteles', 'mocktails', 'calientes'));
  end if;
end $$;

create index if not exists recetas_categoria_idx
  on public.recetas (categoria, activo, orden);

insert into public.recetas
  (id, nombre, subtitulo, slogan, descripcion, imagen, ingredientes, orden, activo, categoria)
values
  (30, 'Sunrise', null, 'Amanecer sin alcohol', 'El amanecer en un vaso: naranja y granadina, sin alcohol.', 'images/mocktails/sunrise.jpg',
   array['Jarabe de granadina', 'Jugo de naranja'], 30, true, 'mocktails'),

  (31, 'Shirley Temple', null, 'El clásico dulce', 'Dulce, burbujeante y con un toque de granadina.', 'images/mocktails/shirley-temple.jpg',
   array['Ginger Ale o Sprite', 'Jarabe de granadina'], 31, true, 'mocktails'),

  (32, 'Huracán', null, 'Huracán tropical', 'Una explosión tropical de naranja, durazno, mango y manzana.', 'images/mocktails/huracan.jpg',
   array['Jugo de naranja', 'Jugo de durazno', 'Jugo de mango', 'Jugo de manzana', 'Jarabe de granadina'], 32, true, 'mocktails'),

  (33, 'Mojito Virgen', 'Arándano y maracuyá', 'Mojito sin alcohol', 'Menta fresca, lima y frutos rojos en versión sin alcohol.', 'images/mocktails/mojito-virgen.jpg',
   array['Hierba buena', 'Limón', 'Jarabe de goma', 'Arándano', 'Maracuyá', 'Agua con gas'], 33, true, 'mocktails'),

  (34, 'Piña Colada virgen', null, 'Tropical y cremoso', 'Cremosa, tropical y refrescante, sin alcohol.', 'images/mocktails/pina-colada-virgen.jpg',
   array['Pulpa de piña', 'Jugo de piña', 'Crema de coco'], 34, true, 'mocktails'),

  (35, 'Machu Picchu virgen', null, 'Capas andinas', 'Capas de menta, naranja y granadina en versión sin alcohol.', 'images/mocktails/machu-picchu-virgen.jpg',
   array['Jarabe de menta', 'Jugo de naranja', 'Jarabe de granadina'], 35, true, 'mocktails'),

  (36, 'Colada de fresa virgen', null, 'Fresa cremosa', 'Fresa, coco y cremosidad en una versión sin alcohol.', 'images/mocktails/colada-de-fresa-virgen.jpg',
   array['Pulpa de fresa', 'Leche', 'Yogur', 'Crema de coco'], 36, true, 'mocktails'),

  (37, 'Hada Verde', null, 'Magia de menta', 'Menta fresca, limón y burbujas.', 'images/mocktails/hada-verde.jpg',
   array['Jarabe de menta', 'Sprite', 'Limón'], 37, true, 'mocktails')
on conflict (id) do nothing;

-- Vitrinas públicas: solo nombre, imagen y frase corta. Nunca ingredientes.
create or replace function public.carta_previews()
returns jsonb
language sql
security definer
set search_path = public
as $$
  with ranked as (
    select
      r.categoria,
      r.id,
      r.nombre,
      r.imagen,
      r.slogan,
      row_number() over (partition by r.categoria order by random()) as rn,
      count(*) over (partition by r.categoria) as total
    from public.recetas r
    where r.activo = true
      and r.categoria in ('cocteles', 'mocktails')
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'categoria', categoria,
        'total', total,
        'id', id,
        'nombre', nombre,
        'imagen', imagen,
        'slogan', slogan
      )
      order by categoria, rn
    ),
    '[]'::jsonb
  )
  from ranked
  where rn <= 6;
$$;

revoke all on function public.carta_previews() from public, anon;
grant execute on function public.carta_previews() to anon, authenticated;
