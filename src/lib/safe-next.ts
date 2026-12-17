/**
 * Devuelve `next` solo si es una ruta interna segura; si no, `porDefecto`.
 * Acepta rutas que empiezan con "/", pero no "//" ni "/\" (el navegador las trata como
 * otro dominio) ni caracteres de control (tab, salto de línea…), que algunos navegadores ignoran.
 */
export function safeNext(next: unknown, porDefecto = "/ventas"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 2048) return porDefecto;
  if (!next.startsWith("/")) return porDefecto;
  if (next.startsWith("//") || next.startsWith("/\\")) return porDefecto;
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return porDefecto;
  return next;
}
