-- ============================================================
-- GENVAL 360° · Reinicio total de la base de datos (RPC)
-- Borra TODAS las tablas y deja la base desde cero.
-- Requiere la clave de administración (123456) como validación.
-- ============================================================

create or replace function public.genval_reset_database(pin text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  if pin is null or pin <> '123456' then
    raise exception 'Clave de administración inválida';
  end if;

  truncate table public.genval_cobranzas_acciones cascade;
  truncate table public.genval_comprobantes   cascade;
  truncate table public.genval_clientes       cascade;
  truncate table public.genval_vendedores     cascade;
  truncate table public.genval_localidades    cascade;
  truncate table public.genval_brands         cascade;

  select json_build_object(
    'ok', true,
    'message', 'Base de datos reiniciada desde cero'
  ) into result;

  return result;
end;
$$;

revoke execute on function public.genval_reset_database(text) from public;
grant execute on function public.genval_reset_database(text) to anon, authenticated;
