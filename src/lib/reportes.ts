import "server-only";
import { io } from "next/cache";
import { sql } from "@/lib/db";

/** Mes en formato YYYY-MM. Por defecto, el mes actual en Bogotá. */
export function normalizarMes(mes?: string | null): string {
  if (mes && /^\d{4}-\d{2}$/.test(mes)) return mes;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit" })
    .format(new Date())
    .slice(0, 7);
}

// Meta general acordada con Koratti cuando el mes no tiene fila en core.metas.
const META_BASE = 700_000_000;

export type Fila = { nombre: string; venta: number };

export type ResumenVentas = {
  mes: string;
  ventaNeta: number;
  ventaBruta: number;
  notasCredito: number;
  facturas: number;
  clientes: number;
  meta: number;
  niveles: number[];
  porDia: { fecha: string; venta: number }[];
  porMarca: Fila[];
  porVendedor: Fila[];
  porSede: Fila[];
};

// Toda la venta se mide neta y sin IVA: facturas menos notas crédito (reportes.ventas_netas_items).
export async function getResumenVentas(mesParam?: string | null): Promise<ResumenVentas> {
  await io();
  const mes = normalizarMes(mesParam);
  const inicio = `${mes}-01`;

  // Una sola consulta: el pooler de Supabase en modo transacción no tolera varias consultas
  // encadenadas en la misma conexión (quedan colgadas en ClientRead).
  const [row] = await sql`
    with base as (
      select tipo_documento, documento_id, cliente_identificacion, fecha, marca, vendedor_reporte, sede, venta_sin_iva
      from reportes.ventas_netas_items
      where mes = ${inicio}::date
    )
    select json_build_object(
      'neta', coalesce((select sum(venta_sin_iva) from base), 0),
      'bruta', coalesce((select sum(venta_sin_iva) from base where tipo_documento = 'factura'), 0),
      'notas', coalesce((select -sum(venta_sin_iva) from base where tipo_documento = 'nota_credito'), 0),
      'facturas', (select count(distinct documento_id) from base where tipo_documento = 'factura'),
      'clientes', (select count(distinct cliente_identificacion) from base where tipo_documento = 'factura'),
      'meta', (select meta from core.metas where mes = ${inicio}::date limit 1),
      'niveles', (select niveles from core.metas where mes = ${inicio}::date limit 1),
      'porDia', coalesce((select json_agg(d order by d.fecha) from (
          select to_char(fecha, 'YYYY-MM-DD') as fecha, sum(venta_sin_iva) as venta from base group by fecha) d), '[]'),
      'porMarca', coalesce((select json_agg(x order by x.venta desc) from (
          select coalesce(marca, 'Sin marca') as nombre, sum(venta_sin_iva) as venta from base group by 1) x), '[]'),
      'porVendedor', coalesce((select json_agg(x order by x.venta desc) from (
          select coalesce(vendedor_reporte, 'Sin vendedor') as nombre, sum(venta_sin_iva) as venta from base group by 1) x), '[]'),
      'porSede', coalesce((select json_agg(x order by x.venta desc) from (
          select coalesce(sede, 'Sin sede') as nombre, sum(venta_sin_iva) as venta from base group by 1) x), '[]')
    ) as data`;

  const d = row.data as {
    neta: number; bruta: number; notas: number; facturas: number; clientes: number;
    meta: number | null; niveles: number[] | null;
    porDia: { fecha: string; venta: number }[];
    porMarca: Fila[]; porVendedor: Fila[]; porSede: Fila[];
  };
  const num = (v: unknown) => Number(v ?? 0);
  const filas = (xs: Fila[]) => xs.map((x) => ({ nombre: x.nombre, venta: num(x.venta) }));

  return {
    mes,
    ventaNeta: num(d.neta),
    ventaBruta: num(d.bruta),
    notasCredito: num(d.notas),
    facturas: num(d.facturas),
    clientes: num(d.clientes),
    meta: d.meta != null ? num(d.meta) : META_BASE,
    niveles: (d.niveles ?? [0.8, 0.9, 1]).map(Number),
    porDia: d.porDia.map((x) => ({ fecha: x.fecha, venta: num(x.venta) })),
    porMarca: filas(d.porMarca),
    porVendedor: filas(d.porVendedor),
    porSede: filas(d.porSede),
  };
}

