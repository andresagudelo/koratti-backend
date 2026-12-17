import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { accesoTv, esUsuarioTv, sesionVencida } from "@/lib/sesion";

const PUBLIC_PATHS = ["/login", "/auth", "/actualizar-clave"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Refresca la sesión en cada request. No poner código entre createServerClient y getClaims.
  // getClaims valida la firma del JWT (con las llaves públicas del proyecto si son asimétricas, o
  // contra Supabase si no) y evita una llamada a Auth en cada request. Las páginas y la API siguen
  // validando con getUser(), que consulta a Supabase.
  const { data } = await supabase.auth.getClaims();
  let user = data?.claims?.sub ? data.claims : null;

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  // Sesiones de más de DURACION_SESION_DIAS (salvo USUARIOS_SESION_PERMANENTE): se cierran en este
  // navegador y se pide ingresar de nuevo. signOut borra las cookies a través de setAll.
  if (user && sesionVencida(user)) {
    await supabase.auth.signOut({ scope: "local" });
    user = null;
    const conCookies = (r: NextResponse) => {
      response.cookies.getAll().forEach((c) => r.cookies.set(c));
      return r;
    };
    if (path.startsWith("/api/")) {
      return conCookies(NextResponse.json({ error: "Sesión expirada" }, { status: 401 }));
    }
    if (isPublic) return response; // /login, /auth…: se muestran ya sin sesión
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("error", "sesion");
    url.searchParams.set("next", path);
    return conCookies(NextResponse.redirect(url));
  }

  if (!user && !isPublic) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  // La cuenta del TV (sesión permanente) solo ve el tablero de ventas.
  if (user && esUsuarioTv(user)) {
    const acceso = accesoTv(path, PUBLIC_PATHS);
    if (acceso === "prohibir") return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
    if (acceso === "a-ventas" || path === "/login") {
      const url = new URL("/ventas", request.url);
      url.searchParams.set("modo", "tv");
      return NextResponse.redirect(url);
    }
  }

  if (user && path === "/login") {
    return NextResponse.redirect(new URL("/ventas", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
