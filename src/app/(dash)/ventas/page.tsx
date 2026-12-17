import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getTableroVentas } from "@/lib/tablero-ventas";
import { VentasTablero } from "@/components/tablero/ventas-tablero";

export const metadata = { title: "Ventas · Koratti" };

type Props = { searchParams: Promise<{ mes?: string; modo?: string }> };

export default function VentasPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<div className="app"><div className="sin-datos">Cargando ventas...</div></div>}>
      <Ventas searchParams={searchParams} />
    </Suspense>
  );
}

async function Ventas({ searchParams }: Props) {
  // Cada consulta de datos valida la sesión, sin depender solo del proxy.
  const user = await getUser();
  if (!user) redirect("/login");
  const { mes, modo } = await searchParams;
  const datos = await getTableroVentas(mes);
  if (!datos) {
    return <div className="app"><div className="sin-datos">Sin datos de ventas para este mes</div></div>;
  }
  return <VentasTablero datos={datos} email={user.email} modoTv={modo === "tv"} />;
}
