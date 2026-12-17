import "server-only";
import { io } from "next/cache";
import { sql } from "@/lib/db";
import { ayer, hoyBogota } from "@/lib/calendario";
import { META_BASE } from "@/lib/constantes";

// Datos del tablero financiero con la forma que usa finanzas-graficos.ts (especificación v1.0, sección 5).
// Todo sale de Supabase: ventas de reportes.ventas_tablero_items, formas de pago y crédito de
// reportes.cobros, compras, gastos y proveedores de reportes.compras_items, y el flujo de caja de
// reportes.flujo_caja.

type Pares = [string, number][];
type Montos = Record<string, number>;

export type MesFinanzas = {
  mes: string;
  bruto: number; notas: number; neta: number; envios: number; apoyo: number; venta_meta: number;
  facturas: number; ventas_con_iva: number;
  formas_pago: Montos;
  categorias: Montos;
  cat_grupos: Record<string, Montos>;
  cat_productos: Record<string, Pares>;
  segmentos: Montos;
  canales: Montos;
  seg_cat: Record<string, Montos>;
  marcas: Montos;
  /** [canal, segmento, categoría, venta] */
  cubo: [string, string, string, number][];
  credito_clientes: Pares;
  /** Compras de mercancía (clase 'mercancia'), sin IVA, y su IVA. */
  compras_total: number; compras_iva: number;
  /** Compras sin IVA por marca, con los mismos nombres de marca que ventas. */
  compras_grupo: Montos;
  /**
   * Flujo de caja real del mes (reportes.flujo_caja, por la fecha del pago, con IVA), por origen:
   * entradas 'Venta de contado' y 'Recibo de caja'; salidas 'Recibo de pago' y 'Compra de contado'.
   */
  flujo: Montos;
  /** El mismo flujo por medio (Bancolombia, Davivienda, Efectivo, Tarjetas…), separado en entradas y salidas. */
  flujo_medios: { entrada: Montos; salida: Montos };
  /** Principales proveedores de mercancía, sin IVA. */
  proveedores: Pares;
  /** Gastos (clase 'gasto') sin IVA por concepto. */
  gastos: Montos; gastos_total: number;
  /** true si el mes tiene compras o gastos */
  con_compras: boolean;
};

export type DatosFinanzas = { meses: MesFinanzas[]; meta: number };

const n = (v: unknown) => Number(v ?? 0);
const sumar = (o: Montos, k: string, v: number) => { o[k] = (o[k] ?? 0) + v; };

/** Agrupa las formas de pago de Siigo como en la vista aprobada. */
export function grupoFormaPago(forma: string | null, esCredito: boolean): string {
  const f = (forma ?? "").trim();
  if (esCredito) return "Crédito";
  if (f === "Cuenta bancaria Davivienda") return "Transferencia Davivienda";
  if (f === "Cuenta bancaria Bancolombia") return "Transferencia Bancolombia";
  if (/^voutcher/i.test(f)) return "Datáfono";
  if (["Ventas Digitales MP", "Wompi", "Mercado Pago ecommerce"].includes(f)) return "Pasarelas en línea";
  if (/^(addi|sistecr[eé]dito|vanti)$/i.test(f)) return "Financieras (Addi, Sistecrédito, Vanti)";
  return f || "Sin forma de pago";
}

/**
 * Desde esta fecha los clientes nuevos se codifican con el manual. Provisional: confirmar día exacto con Luisa.
 * Va como parámetro de la consulta (creado_siigo < FECHA_CORTE_CODIGOS).
 */
export const FECHA_CORTE_CODIGOS = "2026-06-01";

/** Orígenes del 2.º dígito de la sucursal (Manual de codificación de clientes de Koratti, v1, nov 2026). */
const ORIGENES: Record<string, string> = {
  "1": "Mostrador / gestión propia", // también cuando el origen es desconocido
  "2": "Pauta Google",
  "3": "Página web orgánica",
  "4": "Redes sociales",
  "5": "Feria / evento",
  "6": "Referido de aliado experto",
  "7": "Referido de otro cliente",
  "8": "Servillio",
};

/**
 * Canal de origen a partir de la sucursal del cliente en Siigo (cliente_branch_office).
 * Según el manual, la sucursal tiene 3 dígitos: 1.º tipo de cliente (1–6), 2.º origen (1–8),
 * 3.º categoría (1–3). Excepción: 001 = Grupo H, sin origen ni categoría.
 * - 001 → "Grupo H".
 * - 444, 555, 666 y 777 (repetidos que el manual no admite) → siempre "Código anterior".
 * - 111, 222 y 333 → "Código anterior" si el cliente se creó en Siigo antes de FECHA_CORTE_CODIGOS
 *   o si no se conoce su fecha (reportes.clientes_creacion); si se creó desde esa fecha, se lee con
 *   el manual, porque también son códigos válidos.
 * - Otros códigos que empiezan por 7 → "Grupo H", igual que el segmento en la base.
 * - Código de 3 dígitos válido → nombre del origen.
 * - Sin sucursal, o código que no cumple el manual → "Sin dato de origen".
 */
export function canalOrigen(sucursal: number | null, creadoAntesDelCorte: boolean | null = null): string {
  if (sucursal === 1) return "Grupo H";
  if (sucursal == null || sucursal < 100 || sucursal > 999) return "Sin dato de origen";
  const [tipo, origen, categoria] = String(sucursal);
  if (tipo === origen && origen === categoria) {
    if (!["1", "2", "3"].includes(tipo) || creadoAntesDelCorte !== false) return "Código anterior";
  }
  if (tipo === "7") return "Grupo H";
  if (!/[1-6]/.test(tipo) || !ORIGENES[origen] || !/[1-3]/.test(categoria)) return "Sin dato de origen";
  return ORIGENES[origen];
}

type Crudo = {
  tot: { m: string; bruto: unknown; notas: unknown; neta: unknown; envios: unknown; apoyo: unknown; venta_meta: unknown; facturas: unknown }[] | null;
  cubo: { m: string; suc: number | null; antes: boolean | null; seg: string; cat: string; v: unknown }[] | null;
  grupos: { m: string; cat: string; grupo: string; v: unknown }[] | null;
  prod: { m: string; cat: string; item: string; v: unknown }[] | null;
  marcas: { m: string; marca: string; v: unknown }[] | null;
  fp: { m: string; forma_pago: string | null; credito: boolean; v: unknown }[] | null;
  cred: { m: string; cliente: string; v: unknown }[] | null;
  compras: { m: string; total: unknown; iva: unknown; gastos: unknown }[] | null;
  cgrupo: { m: string; marca: string; v: unknown }[] | null;
  flujo: { m: string; sentido: string; origen: string; medio: string; v: unknown }[] | null;
  prov: { m: string; proveedor: string; v: unknown }[] | null;
  gastos: { m: string; concepto: string; v: unknown }[] | null;
  meta: unknown;
};

export async function getTableroFinanzas(): Promise<DatosFinanzas | null> {
  await io();
  // Igual que ventas: hasta el día anterior, porque la sincronización con Siigo corre cada noche.
  const corte = ayer(hoyBogota());

  // Una sola consulta: el pooler de Supabase en modo transacción no tolera consultas encadenadas.
  const [row] = await sql`
    with base as (
      select to_char(i.mes, 'YYYY-MM') as m, i.tipo_documento, i.documento_id, i.item_codigo, i.item,
             case when i.es_envio then 'Envíos' when i.es_apoyo then 'Apoyo publicitario'
                  else coalesce(i.categoria, 'Sin categoría') end as cat,
             coalesce(i.grupo_siigo, 'Sin grupo') as grupo,
             coalesce(i.segmento, 'Sin segmento') as seg,
             i.sucursal_cliente as suc,
             -- null si no se conoce la fecha de creación del cliente en Siigo
             (cc.creado_siigo < ${FECHA_CORTE_CODIGOS}::date) as antes,
             coalesce(i.marca, 'Accesorios y otros') as marca,
             i.es_envio, i.es_apoyo, i.venta_sin_iva as v
      from reportes.ventas_tablero_items i
      -- una fila por cliente y sucursal (pre-agregada para no duplicar ventas)
      left join (select cliente_identificacion, sucursal, min(creado_siigo) as creado_siigo
                 from reportes.clientes_creacion group by 1, 2) cc
        on cc.cliente_identificacion = i.cliente_identificacion and cc.sucursal = i.sucursal_cliente
      where i.mes >= (select min(mes) from reportes.ventas_tablero_items where tipo_documento = 'factura')
        and i.fecha <= ${corte}::date
    ),
    cob as (
      select * from reportes.cobros where fecha <= ${corte}::date
    ),
    comp as (
      select to_char(mes, 'YYYY-MM') as m, clase, proveedor_identificacion,
             coalesce(proveedor, 'Proveedor sin nombre') as proveedor,
             coalesce(marca, 'Accesorios y otros') as marca,
             coalesce(concepto_gasto, 'Otros gastos') as concepto,
             valor_sin_iva, iva, valor_con_iva
      from reportes.compras_items
      where mes >= (select min(mes) from reportes.ventas_tablero_items where tipo_documento = 'factura')
        and fecha <= ${corte}::date
    )
    select json_build_object(
      'tot', (select json_agg(t) from (
          select m,
                 sum(v) filter (where tipo_documento = 'factura') as bruto,
                 -sum(v) filter (where tipo_documento = 'nota_credito') as notas,
                 sum(v) as neta,
                 sum(v) filter (where es_envio) as envios,
                 sum(v) filter (where es_apoyo) as apoyo,
                 sum(v) filter (where not es_envio and not es_apoyo) as venta_meta,
                 count(distinct documento_id) filter (where tipo_documento = 'factura') as facturas
          from base group by m order by m) t),
      'cubo', (select json_agg(t) from (
          select m, suc, antes, seg, cat, sum(v) as v from base group by 1, 2, 3, 4, 5) t),
      'grupos', (select json_agg(t) from (
          select m, cat, grupo, sum(v) as v from base group by 1, 2, 3) t),
      'prod', (select json_agg(t) from (
          select m, cat, item, v from (
            select m, cat, max(item) as item, sum(v) as v,
                   row_number() over (partition by m, cat order by sum(v) desc) as rn
            from base where tipo_documento = 'factura' group by m, cat, item_codigo) x
          where rn <= 8) t),
      'marcas', (select json_agg(t) from (
          select m, marca, sum(v) as v from base where not es_envio and not es_apoyo group by 1, 2) t),
      'fp', (select json_agg(t) from (
          select to_char(mes, 'YYYY-MM') as m, forma_pago, bool_or(es_credito) as credito, sum(valor) as v
          from cob group by 1, 2) t),
      'cred', (select json_agg(t) from (
          select m, cliente, v from (
            select to_char(c.mes, 'YYYY-MM') as m, coalesce(f.cliente, 'Cliente sin nombre') as cliente, sum(c.valor) as v,
                   row_number() over (partition by c.mes order by sum(c.valor) desc) as rn
            from cob c
            left join (
              select distinct on (documento_id) documento_id, cliente_identificacion, cliente
              from reportes.ventas_tablero_items where tipo_documento = 'factura'
            ) f on f.documento_id = c.factura_id
            where c.es_credito
            group by c.mes, f.cliente_identificacion, f.cliente) x
          where rn <= 8) t),
      'compras', (select json_agg(t) from (
          select m,
                 sum(valor_sin_iva) filter (where clase = 'mercancia') as total,
                 sum(iva) filter (where clase = 'mercancia') as iva,
                 sum(valor_sin_iva) filter (where clase = 'gasto') as gastos
          from comp group by m) t),
      'cgrupo', (select json_agg(t) from (
          select m, marca, sum(valor_sin_iva) as v from comp where clase = 'mercancia' group by 1, 2) t),
      'flujo', (select json_agg(t) from (
          select to_char(fecha, 'YYYY-MM') as m, sentido, origen, coalesce(medio, 'Otros') as medio, sum(valor) as v
          from reportes.flujo_caja
          where fecha <= ${corte}::date
            and fecha >= (select min(mes) from reportes.ventas_tablero_items where tipo_documento = 'factura')
          group by 1, 2, 3, 4) t),
      'prov', (select json_agg(t) from (
          select m, proveedor, v from (
            select m, max(proveedor) as proveedor, sum(valor_sin_iva) as v,
                   row_number() over (partition by m order by sum(valor_sin_iva) desc) as rn
            from comp where clase = 'mercancia' group by m, proveedor_identificacion, proveedor) x
          where rn <= 15) t),
      'gastos', (select json_agg(t) from (
          select m, concepto, sum(valor_sin_iva) as v from comp where clase = 'gasto' group by 1, 2) t),
      'meta', (select meta from core.metas order by mes desc limit 1)
    ) as data`;

  const d = row?.data as Crudo | undefined;
  const tot = (d?.tot ?? []).filter((t) => n(t.facturas) > 0);
  if (!d || tot.length === 0) return null;

  const compras = new Map((d.compras ?? []).map((c) => [c.m, c]));
  const meses: MesFinanzas[] = tot.map((t) => {
    const c = compras.get(t.m);
    const comprasTotal = n(c?.total), gastosTotal = n(c?.gastos);
    return {
      mes: t.m,
      bruto: n(t.bruto), notas: n(t.notas), neta: n(t.neta), envios: n(t.envios), apoyo: n(t.apoyo),
      venta_meta: n(t.venta_meta), facturas: n(t.facturas), ventas_con_iva: 0,
      formas_pago: {}, categorias: {}, cat_grupos: {}, cat_productos: {}, segmentos: {}, canales: {}, seg_cat: {},
      marcas: {}, cubo: [], credito_clientes: [],
      compras_total: comprasTotal, compras_iva: n(c?.iva),
      compras_grupo: {}, flujo: {}, flujo_medios: { entrada: {}, salida: {} }, proveedores: [], gastos: {}, gastos_total: gastosTotal,
      con_compras: comprasTotal !== 0 || gastosTotal !== 0,
    };
  });
  const porMes = new Map(meses.map((m) => [m.mes, m]));

  for (const r of d.cgrupo ?? []) {
    const m = porMes.get(r.m);
    if (m) sumar(m.compras_grupo, r.marca, n(r.v));
  }
  for (const r of d.flujo ?? []) {
    const m = porMes.get(r.m);
    if (!m) continue;
    sumar(m.flujo, r.origen, n(r.v));
    if (r.sentido === "entrada" || r.sentido === "salida") sumar(m.flujo_medios[r.sentido], r.medio, n(r.v));
  }
  for (const r of d.prov ?? []) {
    const m = porMes.get(r.m);
    if (m) m.proveedores.push([r.proveedor, n(r.v)]);
  }
  for (const m of meses) m.proveedores.sort((a, b) => b[1] - a[1]);
  for (const r of d.gastos ?? []) {
    const m = porMes.get(r.m);
    if (m) sumar(m.gastos, r.concepto, n(r.v));
  }

  // Cubo canal × segmento × categoría: el canal se calcula aquí y se vuelve a sumar.
  const cubos = new Map<string, Map<string, number>>();
  for (const r of d.cubo ?? []) {
    const m = porMes.get(r.m);
    if (!m) continue;
    const v = n(r.v), canal = canalOrigen(r.suc, r.antes);
    sumar(m.categorias, r.cat, v);
    sumar(m.segmentos, r.seg, v);
    sumar(m.canales, canal, v);
    sumar((m.seg_cat[r.seg] ??= {}), r.cat, v);
    const cubo = cubos.get(r.m) ?? new Map<string, number>();
    const k = JSON.stringify([canal, r.seg, r.cat]);
    cubo.set(k, (cubo.get(k) ?? 0) + v);
    cubos.set(r.m, cubo);
  }
  for (const [mes, cubo] of cubos) {
    porMes.get(mes)!.cubo = [...cubo].map(([k, v]) => [...(JSON.parse(k) as [string, string, string]), v]);
  }

  for (const r of d.grupos ?? []) {
    const m = porMes.get(r.m);
    if (m) sumar((m.cat_grupos[r.cat] ??= {}), r.grupo, n(r.v));
  }
  for (const r of d.prod ?? []) {
    const m = porMes.get(r.m);
    if (m) (m.cat_productos[r.cat] ??= []).push([r.item, n(r.v)]);
  }
  for (const m of meses) for (const c in m.cat_productos) m.cat_productos[c].sort((a, b) => b[1] - a[1]);

  for (const r of d.marcas ?? []) {
    const m = porMes.get(r.m);
    if (m) sumar(m.marcas, r.marca, n(r.v));
  }
  for (const r of d.fp ?? []) {
    const m = porMes.get(r.m);
    if (!m) continue;
    sumar(m.formas_pago, grupoFormaPago(r.forma_pago, r.credito), n(r.v));
    m.ventas_con_iva += n(r.v);
  }
  for (const r of d.cred ?? []) {
    const m = porMes.get(r.m);
    if (m) m.credito_clientes.push([r.cliente, n(r.v)]);
  }
  for (const m of meses) m.credito_clientes.sort((a, b) => b[1] - a[1]);

  return { meses, meta: d.meta != null ? n(d.meta) : META_BASE };
}
