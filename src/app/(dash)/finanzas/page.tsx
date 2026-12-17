import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { esUsuarioTv } from "@/lib/sesion";
import { getTableroFinanzas } from "@/lib/tablero-finanzas";
import { FinanzasTablero } from "@/components/tablero/finanzas-tablero";

export const metadata = { title: "Finanzas · Koratti" };

export default function FinanzasPage() {
  return (
    <Suspense fallback={<div className="app"><div className="sin-datos">Cargando finanzas...</div></div>}>
      <Finanzas />
    </Suspense>
  );
}

async function Finanzas() {
  // Cada consulta de datos valida la sesión, sin depender solo del proxy.
  const user = await getUser();
  if (!user) redirect("/login");
  if (esUsuarioTv(user)) redirect("/ventas?modo=tv"); // la cuenta del TV solo ve ventas
  const datos = await getTableroFinanzas();
  if (!datos) {
    return <div className="app"><div className="sin-datos">Sin datos de ventas para mostrar</div></div>;
  }
  return <FinanzasTablero datos={datos} email={user.email} />;
}
