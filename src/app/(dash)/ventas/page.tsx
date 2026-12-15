import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getResumenVentas, type Fila } from "@/lib/reportes";
import { formatM, formatPct } from "@/lib/format";
import { VentasDiarias } from "@/components/ventas-diarias";

export const metadata = { title: "Ventas · Koratti" };

type Props = { searchParams: Promise<{ mes?: string }> };

export default function VentasPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-400">Cargando ventas...</p>}>
      <Ventas searchParams={searchParams} />
    </Suspense>
  );
}

async function Ventas({ searchParams }: Props) {
  // Cada consulta de datos valida la sesión, sin depender solo del proxy.
  if (!(await getUser())) redirect("/login");
  const { mes } = await searchParams;
  const r = await getResumenVentas(mes);
  const avance = r.meta ? r.ventaNeta / r.meta : 0;
  const nivel = [...r.niveles].reverse().find((n) => avance >= n);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Ventas</h1>
          <p className="text-sm text-zinc-500">Venta neta sin IVA (facturas menos notas crédito)</p>
        </div>
        <form className="flex items-center gap-2">
          <input type="month" name="mes" defaultValue={r.mes} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm" />
          <button className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-white">Ver</button>
        </form>
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-zinc-500">Meta del mes {formatM(r.meta)}</p>
          <p className="text-sm text-zinc-500">{nivel ? `Nivel ${formatPct(nivel)} alcanzado` : "Bajo el 80 %"}</p>
        </div>
        <p className="mt-2 text-4xl font-semibold text-zinc-900">
          {formatM(r.ventaNeta)} <span className="text-xl text-zinc-500">{formatPct(avance)}</span>
        </p>
        <div className="relative mt-4 h-3 rounded-full bg-zinc-100">
          <div className="h-3 rounded-full bg-emerald-600" style={{ width: `${Math.min(avance, 1) * 100}%` }} />
          {r.niveles.map((n) => (
            <div key={n} className="absolute top-[-4px] h-5 w-px bg-zinc-400" style={{ left: `${n * 100}%` }} title={formatPct(n)} />
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Venta bruta" value={formatM(r.ventaBruta)} />
        <Kpi label="Notas crédito" value={formatM(r.notasCredito)} />
        <Kpi label="Facturas" value={r.facturas.toLocaleString("es-CO")} />
        <Kpi label="Clientes" value={r.clientes.toLocaleString("es-CO")} />
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="text-sm font-medium text-zinc-700">Venta por día</h2>
        <VentasDiarias data={r.porDia} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Ranking titulo="Por marca" filas={r.porMarca} total={r.ventaNeta} />
        <Ranking titulo="Por vendedor" filas={r.porVendedor} total={r.ventaNeta} />
        <Ranking titulo="Por sede" filas={r.porSede} total={r.ventaNeta} />
      </section>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-xl font-semibold text-zinc-900">{value}</p>
    </div>
  );
}

function Ranking({ titulo, filas, total }: { titulo: string; filas: Fila[]; total: number }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6">
      <h2 className="text-sm font-medium text-zinc-700">{titulo}</h2>
      <ul className="mt-4 space-y-3">
        {filas.map((f) => (
          <li key={f.nombre}>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-700">{f.nombre}</span>
              <span className="font-medium text-zinc-900">{formatM(f.venta)}</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-zinc-100">
              <div className="h-1.5 rounded-full bg-zinc-800" style={{ width: `${total ? Math.max(0, f.venta / total) * 100 : 0}%` }} />
            </div>
          </li>
        ))}
        {filas.length === 0 && <li className="text-sm text-zinc-400">Sin datos para este mes</li>}
      </ul>
    </div>
  );
}
