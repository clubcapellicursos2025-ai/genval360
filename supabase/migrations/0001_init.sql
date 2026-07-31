-- ============================================================
-- GENVAL 360° · Esquema de base de datos (Supabase / PostgreSQL)
-- Estructura relacional limpia para comprobantes normalizados
-- ============================================================

-- ---------- Tablas de referencia ----------

create table if not exists public.genval_brands (
  id        smallint primary key,
  code      text unique not null,          -- KEYNORT, WELLA, L'OREAL, FULLSTO, FARMAVI, SOW
  name      text not null
);

create table if not exists public.genval_localidades (
  id        serial primary key,
  nombre    text unique not null,
  provincia text,
  zona      text
);

create table if not exists public.genval_vendedores (
  id      smallint primary key,             -- 1..26 (VEND 1 .. VEND 26)
  nombre  text not null
);

-- ---------- Tablas de dominio ----------

create table if not exists public.genval_clientes (
  id           text primary key,            -- Nro. de cuenta normalizado
  nombre       text not null,
  localidad    text,
  domicilio    text,
  vendedor_id  smallint references public.genval_vendedores(id) on delete set null,
  cuit         text
);

create table if not exists public.genval_comprobantes (
  id           bigserial primary key,
  cliente_id   text references public.genval_clientes(id) on delete cascade,
  brand_id     smallint references public.genval_brands(id) on delete set null,
  vendedor_id  smallint references public.genval_vendedores(id) on delete set null,
  cbt          text,                        -- CPBT (comprobante)
  fecha        date,                        -- emisión
  vecmto       date,                        -- vencimiento
  importe      numeric(14,2),               -- DATO1
  pagos        numeric(14,2),               -- CRDT3
  saldo        numeric(14,2),               -- DATO4 (negativo = acreedor)
  mora         int default 0,
  fp           text,                        -- forma de pago
  ultpag       date,                        -- último pago
  creditor     boolean default false,       -- saldo a favor / nota de crédito
  ejercicio    text,
  created_at   timestamptz default now(),
  unique (cliente_id, cbt, fecha)
);

create index if not exists idx_comp_clientes on public.genval_comprobantes(cliente_id);
create index if not exists idx_comp_marca   on public.genval_comprobantes(brand_id);
create index if not exists idx_comp_vendedor on public.genval_comprobantes(vendedor_id);
create index if not exists idx_comp_vecmto  on public.genval_comprobantes(vecmto);
create index if not exists idx_comp_saldo   on public.genval_comprobantes(saldo);

-- ---------- CRM: planes de acción y acciones de cobro ----------

create table if not exists public.genval_cobranzas_acciones (
  id           bigserial primary key,
  cliente_id   text references public.genval_clientes(id) on delete cascade,
  vendedor_id  smallint references public.genval_vendedores(id) on delete set null,
  tipo         text not null,               -- 'llamada' | 'visita' | 'promesa_pago' | 'pago_parcial'
  observacion  text,
  fecha_compromiso date,                    -- próxima gestión
  monto_comprometido numeric(14,2),
  estado       text default 'pendiente',    -- 'pendiente' | 'cumplida' | 'vencida'
  usuario      text default current_user,
  created_at   timestamptz default now()
);

create index if not exists idx_acciones_cliente on public.genval_cobranzas_acciones(cliente_id);
create index if not exists idx_acciones_vendedor on public.genval_cobranzas_acciones(vendedor_id);
create index if not exists idx_acciones_estado  on public.genval_cobranzas_acciones(estado);

-- ---------- Vistas de BI ----------

create or replace view public.genval_v_aging_global as
select
  case
    when saldo < 0                          then 'acreedor'
    when (current_date - vecmto) <= 0       then 'al_dia'
    when (current_date - vecmto) <= 30      then 'h30'
    when (current_date - vecmto) <= 60      then '31_60'
    when (current_date - vecmto) <= 90      then '61_90'
    when (current_date - vecmto) <= 120     then '91_120'
    when (current_date - vecmto) <= 150     then '120_150'
    else                                         '150_mas'
  end as bucket,
  sum(saldo) filter (where saldo > 0) as bruto,
  sum(saldo) as neto
from public.genval_comprobantes
group by bucket;

create or replace view public.genval_v_deuda_por_marca as
select
  b.code as marca,
  sum(c.importe) filter (where c.importe > 0) as bruto,
  sum(c.pagos)   as recuperos,
  sum(c.saldo)   as neto
from public.genval_comprobantes c
left join public.genval_brands b on b.id = c.brand_id
group by b.code
order by neto desc nulls last;

create or replace view public.genval_v_vendedores_efectividad as
select
  v.id as vendedor_id,
  v.nombre,
  coalesce(sum(c.importe), 0) as asignado,
  coalesce(sum(c.pagos), 0)   as recuperos,
  coalesce(sum(c.saldo), 0)   as saldo,
  case when coalesce(sum(c.importe), 0) > 0
       then round((sum(c.pagos) / sum(c.importe)) * 100, 1)
       else 0 end as efectividad
from public.genval_vendedores v
left join public.genval_comprobantes c on c.vendedor_id = v.id
group by v.id, v.nombre
order by saldo desc;

-- ---------- RLS ----------

alter table public.genval_brands               enable row level security;
alter table public.genval_localidades          enable row level security;
alter table public.genval_vendedores           enable row level security;
alter table public.genval_clientes             enable row level security;
alter table public.genval_comprobantes         enable row level security;
alter table public.genval_cobranzas_acciones   enable row level security;

-- Lectura pública (dashboard con anon key): solo SELECT
create policy "lectura_publica_brands"       on public.genval_brands             for select using (true);
create policy "lectura_publica_localidades"  on public.genval_localidades        for select using (true);
create policy "lectura_publica_vendedores"   on public.genval_vendedores         for select using (true);
create policy "lectura_publica_clientes"     on public.genval_clientes           for select using (true);
create policy "lectura_publica_comprobantes" on public.genval_comprobantes       for select using (true);

-- Acciones de cobro: lectura + escritura para el equipo
create policy "lectura_publica_acciones" on public.genval_cobranzas_acciones
  for select using (true);
create policy "escritura_publica_acciones" on public.genval_cobranzas_acciones
  for insert with check (true);
create policy "actualizacion_publica_acciones" on public.genval_cobranzas_acciones
  for update using (true) with check (true);

-- Visibilidad de vistas: conceder a anon/authenticated
grant select on all tables in schema public to anon, authenticated;
grant select on public.genval_v_aging_global, public.genval_v_deuda_por_marca, public.genval_v_vendedores_efectividad
  to anon, authenticated;
