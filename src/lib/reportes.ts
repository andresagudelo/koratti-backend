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

  const [totales, meta, porDia, porMarca, porVendedor, porSede] = await Promise.all([
    sql`
      select
        coalesce(sum(venta_sin_iva), 0)::float8 as neta,
        coalesce(sum(venta_sin_iva) filter (where tipo_documento = 'factura'), 0)::float8 as bruta,
        coalesce(-sum(venta_sin_iva) filter (where tipo_documento = 'nota_credito'), 0)::float8 as notas,
        count(distinct documento_id) filter (where tipo_documento = 'factura')::int as facturas,
        count(distinct cliente_identificacion) filter (where tipo_documento = 'factura')::int as clientes
      from reportes.ventas_netas_items
      where mes = ${inicio}::date`,
    sql`select meta::float8 as meta, niveles from core.metas where mes = ${inicio}::date limit 1`,
    sql`
      select to_char(fecha, 'YYYY-MM-DD') as fecha, sum(venta_sin_iva)::float8 as venta
      from reportes.ventas_netas_items where mes = ${inicio}::date
      group by fecha order by fecha`,
    sql`
      select coalesce(marca, 'Sin marca') as nombre, sum(venta_sin_iva)::float8 as venta
      from reportes.ventas_netas_items where mes = ${inicio}::date
      group by 1 order by 2 desc`,
    sql`
      select coalesce(vendedor_reporte, 'Sin vendedor') as nombre, sum(venta_sin_iva)::float8 as venta
      from reportes.ventas_netas_items where mes = ${inicio}::date
      group by 1 order by 2 desc`,
    sql`
      select coalesce(sede, 'Sin sede') as nombre, sum(venta_sin_iva)::float8 as venta
      from reportes.ventas_netas_items where mes = ${inicio}::date
      group by 1 order by 2 desc`,
  ]);

  const t = totales[0];
  const m = meta[0];
  return {
    mes,
    ventaNeta: t.neta,
    ventaBruta: t.bruta,
    notasCredito: t.notas,
    facturas: t.facturas,
    clientes: t.clientes,
    meta: m?.meta ?? META_BASE,
    niveles: (m?.niveles ?? [0.8, 0.9, 1]).map(Number),
    porDia: porDia as unknown as ResumenVentas["porDia"],
    porMarca: porMarca as unknown as Fila[],
    porVendedor: porVendedor as unknown as Fila[],
    porSede: porSede as unknown as Fila[],
  };
}
