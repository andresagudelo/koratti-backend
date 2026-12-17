import "server-only";
import { io } from "next/cache";
import { sql } from "@/lib/db";
import { ayer, diasHabiles, hoyBogota } from "@/lib/calendario";
import { META_BASE, META_VENDEDOR_2026, NIVELES_BASE, VENDEDORES_SIN_META, VENDEDOR_POR_DEFECTO, esMesValido } from "@/lib/constantes";

// Datos del tablero de ventas con la misma forma que usa el prototipo (ventas/index.html).
// Reglas: especificación de tableros v1.0, secciones 2 y 4.

export type DatosVentas = {
  mes: string;
  /** Meses con facturas, del más reciente al más antiguo (AAAA-MM). */
  meses_disponibles: string[];
  mes_fin: string;
  kpi: { sin_iva: number; bruto: number; notas: number; facturas: number; clientes: number; neta: number; envios_excl: number; apoyo_excl: number };
  envios: { venta: number; facturas: number };
  meta: {
    meta: number; niveles: number[]; dias_habiles: number; dias_transcurridos: number; mes_cerrado: boolean;
    festivos: number[]; metas_vendedor: Record<string, number>;
  };
  dias: { fecha: string; venta: number; facturas: number }[];
  vendedores: { vendedor: string; venta: number; facturas: number; incluye?: string }[];
  marcas: { marca: string; venta: number; unidades: number; detalle?: string }[];
  productos: { item: string; marca: string; unidades: number; venta: number }[];
  semana: { dow: number; venta: number; dias: number }[];
};

type Fila = Record<string, unknown>;
const n = (v: unknown) => Number(v ?? 0);

/** Meses con facturas, del más reciente al más antiguo. */
async function mesesConFacturas(): Promise<string[]> {
  const [row] = await sql`
    select coalesce(json_agg(m order by m desc), '[]') as meses from (
      select distinct to_char(mes, 'YYYY-MM') as m
      from reportes.ventas_tablero_items where tipo_documento = 'factura'
    ) x`;
  return (row?.meses as string[]) ?? [];
}

/** Mes pedido si es válido; si no, el mes en curso si ya tiene facturas, o el último con facturas. */
function elegirMes(mesParam: string | null | undefined, meses: string[]): string {
  if (esMesValido(mesParam)) return mesParam;
  const actual = hoyBogota().slice(0, 7);
  return meses.includes(actual) ? actual : meses[0] ?? actual;
}

export async function getTableroVentas(mesParam?: string | null): Promise<DatosVentas | null> {
  await io();
  const meses = await mesesConFacturas();
  const mes = elegirMes(mesParam, meses);
  const hoy = hoyBogota();
  const { habiles, festivos, ultimoDia } = diasHabiles(mes);
  const mesFin = `${mes}-${String(ultimoDia).padStart(2, "0")}`;
  // El tablero muestra hasta el día anterior: la sincronización con Siigo corre cada noche.
  const corte = ayer(hoy) < mesFin ? ayer(hoy) : mesFin;
  const mesCerrado = mesFin < hoy;

  const [row] = await sql`
    with base as (
      select *, (not es_envio and not es_apoyo) as cuenta_meta
      from reportes.ventas_tablero_items
      where mes = ${mes + "-01"}::date and fecha <= ${corte}::date
    ),
    m as (select * from base where cuenta_meta)
    select json_build_object(
      'kpi', json_build_object(
        'sin_iva', coalesce((select sum(venta_sin_iva) from m), 0),
        'bruto', coalesce((select sum(venta_sin_iva) from base where tipo_documento = 'factura'), 0),
        'notas', coalesce((select -sum(venta_sin_iva) from base where tipo_documento = 'nota_credito'), 0),
        'neta', coalesce((select sum(venta_sin_iva) from base), 0),
        'envios_excl', coalesce((select sum(venta_sin_iva) from base where es_envio), 0),
        'apoyo_excl', coalesce((select sum(venta_sin_iva) from base where es_apoyo), 0),
        'facturas', (select count(distinct documento_id) from base where tipo_documento = 'factura'),
        'clientes', (select count(distinct cliente_identificacion) from base where tipo_documento = 'factura')
      ),
      'envios', json_build_object(
        'venta', coalesce((select sum(venta_sin_iva) from base where es_envio), 0),
        'facturas', (select count(distinct documento_id) from base where es_envio and tipo_documento = 'factura')
      ),
      'meta', (select json_build_object('meta', meta, 'niveles', niveles) from core.metas where mes = ${mes + "-01"}::date),
      'vend_meta', coalesce((select json_agg(json_build_object('nombre', nombre, 'tiene_meta', tiene_meta, 'orden', orden)) from core.vendedores_reporte), '[]'),
      'dias', coalesce((select json_agg(d order by d.fecha) from (
          select to_char(fecha, 'YYYY-MM-DD') as fecha, sum(venta_sin_iva) as venta,
                 count(distinct documento_id) filter (where tipo_documento = 'factura') as facturas
          from m group by fecha) d), '[]'),
      'vendedores', coalesce((select json_agg(v) from (
          select vendedor_reporte as vendedor, sum(venta_sin_iva) as venta,
                 count(distinct documento_id) filter (where tipo_documento = 'factura') as facturas,
                 string_agg(distinct vendedor, ', ') filter (where upper(translate(vendedor, 'áéíóúÁÉÍÓÚ', 'aeiouAEIOU')) <> upper(translate(vendedor_reporte, 'áéíóúÁÉÍÓÚ', 'aeiouAEIOU'))) as incluye
          from m group by vendedor_reporte) v), '[]'),
      'marcas', coalesce((select json_agg(x order by x.venta desc) from (
          select coalesce(marca, 'Accesorios y otros') as marca, sum(venta_sin_iva) as venta, sum(cantidad) as unidades
          from m group by 1) x), '[]'),
      'productos', coalesce((select json_agg(p) from (
          select max(item) as item, max(coalesce(marca, 'Accesorios y otros')) as marca, sum(cantidad) as unidades, sum(venta_sin_iva) as venta
          from m group by item_codigo order by sum(venta_sin_iva) desc limit 10) p), '[]')
    ) as data`;

  const d = row?.data as Fila & {
    kpi: Fila; envios: Fila; meta: { meta: number; niveles: number[] } | null;
    vend_meta: { nombre: string; tiene_meta: boolean; orden: number }[];
    dias: Fila[]; vendedores: Fila[]; marcas: Fila[]; productos: Fila[];
  };
  if (!d || d.dias.length === 0) return null;

  const meta = d.meta?.meta != null ? n(d.meta.meta) : META_BASE;
  // Metas por vendedor: fijas en 2026 (META_VENDEDOR_2026) para quien tiene meta. core.vendedores_reporte
  // dice quién la tiene y el orden, pero tiene RLS sin políticas y lector_reportes la lee vacía; en ese
  // caso todos los vendedores tienen meta salvo VENDEDORES_SIN_META, que van al final.
  const nombres = d.vendedores.map((v) => String(v.vendedor));
  const vendMeta = d.vend_meta.length
    ? d.vend_meta
    : nombres.map((nombre) => ({ nombre, tiene_meta: !VENDEDORES_SIN_META.includes(nombre), orden: VENDEDORES_SIN_META.includes(nombre) ? 99 : 1 }));
  const metasVendedor = Object.fromEntries(vendMeta.filter((v) => v.tiene_meta).map((v) => [v.nombre, META_VENDEDOR_2026]));
  const orden = new Map(vendMeta.map((v) => [v.nombre, v.orden]));

  const dias = d.dias.map((x) => ({ fecha: String(x.fecha), venta: n(x.venta), facturas: n(x.facturas) }));
  const ventaDia = new Map(dias.map((x) => [x.fecha, x.venta]));
  const habilesCorte = habiles.filter((h) => h.fecha <= corte);

  // Ritmo por día de la semana: venta de ese día ÷ número de esos días hábiles transcurridos.
  const semana = [1, 2, 3, 4, 5, 6].map((dow) => {
    const ds = habilesCorte.filter((h) => h.dow === dow);
    return { dow, venta: ds.reduce((s, h) => s + (ventaDia.get(h.fecha) ?? 0), 0), dias: ds.length };
  }).filter((s) => s.dias > 0);

  // Marcas: las de menos del 1 % van a "Otras marcas"; "Accesorios y otros" al final.
  const sinIva = n(d.kpi.sin_iva);
  const todas = d.marcas.map((x) => ({ marca: String(x.marca), venta: n(x.venta), unidades: n(x.unidades) }));
  const accesorios = todas.filter((x) => x.marca === "Accesorios y otros");
  const resto = todas.filter((x) => x.marca !== "Accesorios y otros");
  const grandes = resto.filter((x) => x.venta >= sinIva * 0.01);
  const pequenas = resto.filter((x) => x.venta < sinIva * 0.01 && Math.abs(x.venta) >= 1);
  const marcas = [
    ...grandes,
    ...(pequenas.length
      ? [{ marca: "Otras marcas", venta: pequenas.reduce((s, x) => s + x.venta, 0), unidades: 0, detalle: pequenas.map((x) => x.marca).join(", ") }]
      : []),
    ...accesorios,
  ];

  return {
    mes,
    meses_disponibles: meses,
    mes_fin: mesFin,
    kpi: {
      sin_iva: sinIva, bruto: n(d.kpi.bruto), notas: n(d.kpi.notas), neta: n(d.kpi.neta),
      envios_excl: n(d.kpi.envios_excl), apoyo_excl: n(d.kpi.apoyo_excl), facturas: n(d.kpi.facturas), clientes: n(d.kpi.clientes),
    },
    envios: { venta: n(d.envios.venta), facturas: n(d.envios.facturas) },
    meta: {
      meta,
      niveles: (d.meta?.niveles ?? NIVELES_BASE).map(Number),
      dias_habiles: habiles.length,
      dias_transcurridos: mesCerrado ? habiles.length : habilesCorte.length,
      mes_cerrado: mesCerrado,
      festivos,
      metas_vendedor: metasVendedor,
    },
    dias,
    vendedores: d.vendedores
      .map((v) => ({ vendedor: String(v.vendedor), venta: n(v.venta), facturas: n(v.facturas), incluye: v.vendedor === VENDEDOR_POR_DEFECTO ? ((v.incluye as string | null) ?? undefined) : undefined }))
      .sort((a, b) => (orden.get(a.vendedor) ?? 99) - (orden.get(b.vendedor) ?? 99) || a.vendedor.localeCompare(b.vendedor, "es")),
    marcas,
    productos: d.productos.map((p) => ({ item: String(p.item), marca: String(p.marca), unidades: n(p.unidades), venta: n(p.venta) })),
    semana,
  };
}
