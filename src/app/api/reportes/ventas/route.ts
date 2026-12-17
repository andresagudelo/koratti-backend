import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { esUsuarioTv } from "@/lib/sesion";
import { getTableroVentas } from "@/lib/tablero-ventas";
import { esMesValido } from "@/lib/constantes";

// GET /api/reportes/ventas?mes=2026-09
// Devuelve los mismos datos del tablero de ventas (reportes.ventas_tablero_items), para que las cifras coincidan.
// Sin ?mes, el mes en curso si tiene facturas o el último con facturas.
export async function GET(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  if (esUsuarioTv(user)) return NextResponse.json({ error: "Sin acceso" }, { status: 403 });

  const mes = request.nextUrl.searchParams.get("mes");
  if (mes !== null && !esMesValido(mes)) {
    return NextResponse.json({ error: "Mes inválido. Usa el formato AAAA-MM, por ejemplo 2026-09." }, { status: 400 });
  }

  try {
    const data = await getTableroVentas(mes);
    if (!data) return NextResponse.json({ error: "Sin datos de ventas para este mes" }, { status: 404 });
    return NextResponse.json(data, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error consultando reportes" }, { status: 500 });
  }
}
