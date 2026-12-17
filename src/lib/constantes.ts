// Constantes compartidas por los tableros y la API.

/** Meta general acordada con Koratti cuando el mes no tiene fila en core.metas. */
export const META_BASE = 700_000_000;

/**
 * Meta mensual fija de cada vendedor con meta en 2026 (no se divide la meta general).
 * En 2027 se define dónde van las metas por vendedor en la base.
 */
export const META_VENDEDOR_2026 = 350_000_000;

/** Grupos de reporte sin meta propia (se muestran al final, "Sin meta"). */
export const VENDEDORES_SIN_META = ["Ecommerce"];

/** Niveles de la meta cuando core.metas no los define. */
export const NIVELES_BASE = [0.8, 0.9, 1];

/**
 * Grupo de reporte por defecto. En la vista reportes.ventas_items, las ventas de vendedores
 * sin grupo_reporte en core.vendedores quedan a nombre de este vendedor
 * (COALESCE(v.grupo_reporte, 'Andrés Riaño')). En el tablero se muestra a quiénes incluye.
 * Si cambia en la vista, hay que cambiarlo aquí.
 */
export const VENDEDOR_POR_DEFECTO = "Andrés Riaño";

/** Mes AAAA-MM con mes 01–12. */
export const MES_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export const esMesValido = (mes: unknown): mes is string => typeof mes === "string" && MES_RE.test(mes);
