import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { getResumenVentas } from "@/lib/reportes";

// GET /api/reportes/ventas?mes=2026-09
export async function GET(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const data = await getResumenVentas(request.nextUrl.searchParams.get("mes"));
    return NextResponse.json(data, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error consultando reportes" }, { status: 500 });
  }
}
