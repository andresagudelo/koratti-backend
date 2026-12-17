// Duración de las sesiones de la app. Supabase solo tiene límites globales ("Time-box user sessions"),
// así que la regla va aquí y la aplica src/proxy.ts en cada request.

/** Días que dura una sesión desde que la persona ingresó con su contraseña (o enlace). */
export const DURACION_SESION_DIAS = 30;

/** Cuentas cuya sesión no caduca: la del Chromecast del TV de ventas. En minúsculas. */
export const USUARIOS_SESION_PERMANENTE = ["tv@koratti.com.co"];

type Claims = { email?: string; amr?: unknown };

/**
 * Momento (segundos UNIX) en que inició la sesión: el `timestamp` más antiguo del claim `amr`
 * (métodos con los que la persona se autenticó: password, otp, recovery…). No sirve `iat`, que
 * cambia en cada refresh del token. null si el token no trae timestamps en `amr`.
 */
export function inicioSesion(claims: Claims): number | null {
  if (!Array.isArray(claims.amr)) return null;
  const ts = claims.amr
    .map((e) => (e && typeof e === "object" ? Number((e as { timestamp?: unknown }).timestamp) : NaN))
    .filter((t) => Number.isFinite(t) && t > 0);
  return ts.length ? Math.min(...ts) : null;
}

/**
 * true si la sesión pasó de DURACION_SESION_DIAS y la cuenta no es permanente.
 * Si el token no dice cuándo empezó la sesión, no la cierra (Supabase siempre incluye `amr` con
 * timestamps; si algún día no viniera, mejor no sacar a todo el mundo).
 */
export function sesionVencida(claims: Claims, ahora: number = Date.now()): boolean {
  if (esUsuarioTv(claims)) return false;
  const inicio = inicioSesion(claims);
  if (inicio == null) return false;
  return ahora / 1000 - inicio > DURACION_SESION_DIAS * 86400;
}

/** true si es una cuenta de sesión permanente (la del TV), que solo puede ver /ventas. */
export function esUsuarioTv(user: { email?: string | null } | null | undefined): boolean {
  return USUARIOS_SESION_PERMANENTE.includes((user?.email ?? "").trim().toLowerCase());
}

/**
 * Qué puede abrir la cuenta del TV: /ventas (con cualquier query, p. ej. ?modo=tv&mes=…) y las rutas
 * públicas (login, auth, cambio de contraseña). La API responde 403 y cualquier otra página se manda a
 * /ventas?modo=tv. Cerrar sesión funciona porque es una acción de servidor que se envía a /ventas.
 */
export function accesoTv(path: string, publicas: string[]): "permitir" | "a-ventas" | "prohibir" {
  if (path === "/api" || path.startsWith("/api/")) return "prohibir";
  if (path === "/ventas" || path === "/ventas/") return "permitir";
  if (publicas.some((p) => path === p || path.startsWith(`${p}/`))) return "permitir";
  return "a-ventas";
}
