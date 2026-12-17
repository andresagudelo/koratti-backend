// Festivos de Colombia (Ley 51 de 1983, "Ley Emiliani") y días hábiles de lunes a sábado.
// Se calculan, no se guardan: así sirven para cualquier año.

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const masDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** Domingo de Pascua (algoritmo anónimo gregoriano). */
function pascua(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(y, mes, dia);
}

/** Si no cae lunes, pasa al lunes siguiente. */
function aLunes(d: Date): Date {
  const dow = d.getUTCDay(); // 0 domingo, 1 lunes
  return dow === 1 ? d : masDias(d, (8 - dow) % 7);
}

const cache = new Map<number, Set<string>>();

export function festivosColombia(y: number): Set<string> {
  const hit = cache.get(y);
  if (hit) return hit;
  const p = pascua(y);
  const fijos = [utc(y, 1, 1), utc(y, 5, 1), utc(y, 7, 20), utc(y, 8, 7), utc(y, 12, 8), utc(y, 12, 25)];
  const trasladables = [
    utc(y, 1, 6), utc(y, 3, 19), utc(y, 6, 29), utc(y, 8, 15), utc(y, 10, 12), utc(y, 11, 1), utc(y, 11, 11),
    masDias(p, 39), masDias(p, 60), masDias(p, 68), // Ascensión, Corpus Christi, Sagrado Corazón
  ].map(aLunes);
  const santos = [masDias(p, -3), masDias(p, -2)]; // Jueves y Viernes Santo
  const set = new Set([...fijos, ...trasladables, ...santos].map(iso));
  cache.set(y, set);
  return set;
}

export type DiaHabil = { dia: number; fecha: string; dow: number };

/** Días hábiles (lunes a sábado, sin festivos) de un mes AAAA-MM. dow: 1 lunes … 6 sábado. */
export function diasHabiles(mes: string): { habiles: DiaHabil[]; festivos: number[]; ultimoDia: number } {
  const [y, m] = mes.split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const fest = festivosColombia(y);
  const habiles: DiaHabil[] = [];
  const festivos: number[] = [];
  for (let d = 1; d <= ultimoDia; d++) {
    const f = utc(y, m, d);
    const dow = f.getUTCDay();
    if (dow === 0) continue;
    if (fest.has(iso(f))) { festivos.push(d); continue; }
    habiles.push({ dia: d, fecha: iso(f), dow });
  }
  return { habiles, festivos, ultimoDia };
}

/** Fecha de hoy en Bogotá, AAAA-MM-DD. */
export function hoyBogota(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

export function ayer(fecha: string): string {
  const [y, m, d] = fecha.split("-").map(Number);
  return iso(masDias(utc(y, m, d), -1));
}
