"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { DatosVentas } from "@/lib/tablero-ventas";
import { montarVentas } from "./ventas-graficos";
import { Encabezado } from "./encabezado";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-09" → "Septiembre 2026" */
function nombreMes(mes: string): string {
  const nombre = MESES[Number(mes.slice(5, 7)) - 1] ?? mes;
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${mes.slice(0, 4)}`;
}

export function VentasTablero({ datos, email, modoTv }: { datos: DatosVentas; email?: string; modoTv: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const raiz = document.documentElement;
    let recarga: ReturnType<typeof setTimeout> | undefined;
    if (modoTv) {
      raiz.classList.add("tv");
      recarga = setTimeout(() => location.reload(), 30 * 60 * 1000);
    }
    const desmontar = montarVentas(datos);
    return () => {
      desmontar();
      if (recarga) clearTimeout(recarga);
      raiz.classList.remove("tv");
    };
  }, [datos, modoTv]);

  const conMeta = Object.keys(datos.meta.metas_vendedor).length;
  const metaCorta = `$${(datos.meta.meta / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  const meses = datos.meses_disponibles.includes(datos.mes) ? datos.meses_disponibles : [datos.mes, ...datos.meses_disponibles];

  const cambiarMes = (mes: string) => {
    const params = new URLSearchParams({ mes });
    if (modoTv) params.set("modo", "tv");
    router.push(`/ventas?${params.toString()}`);
  };

  return (
    <div className="tv-ventas">
      <div className="app">
        <Encabezado titulo="Tablero de ventas" activo="ventas" email={email}>
          <div className="filtros">
            <label className="chip chip-sel">
              Periodo{" "}
              <select id="sel-mes" aria-label="Mes del tablero" value={datos.mes} onChange={(e) => cambiarMes(e.target.value)}>
                {meses.map((m) => (
                  <option key={m} value={m}>{nombreMes(m)}</option>
                ))}
              </select>
            </label>
          </div>
        </Encabezado>

        <section className="kpis">
          <div className="kpi meta" id="meta" />
          <div id="kpis" style={{ display: "contents" }} />
        </section>

        <section className="fila fila-1">
          <div className="card">
            <h2>Avance del mes frente a la meta <span id="sub-avance" /></h2>
            <div className="grafico" id="g-avance" style={{ minHeight: "18rem" }} />
          </div>
          <div className="card">
            <h2>Ventas por vendedor <span>{conMeta ? `meta de cada uno: ${metaCorta} entre ${conMeta}` : "sin metas por vendedor"}</span></h2>
            <div className="grafico" id="g-vend" />
          </div>
        </section>

        <section className="fila fila-2">
          <div className="card" style={{ gridColumn: "span 2" }}>
            <h2>Semanas del mes <span>venta de cada semana frente a su parte de la meta</span></h2>
            <div className="grafico" id="g-sprint" />
          </div>
          <div className="card" style={{ gridColumn: "span 2" }}>
            <h2>Ventas por marca <span>sin IVA · % de la venta</span></h2>
            <div className="grafico" id="g-marca" />
          </div>
        </section>

        <section className="fila fila-2">
          <div className="card" style={{ gridColumn: "span 2" }}>
            <h2>Top productos <span>sin IVA</span></h2>
            <ul className="lista lista-2col" id="l-prod" />
          </div>
          <div className="card" style={{ gridColumn: "span 2" }}>
            <h2>Ritmo por día de la semana <span>promedio de venta por día</span></h2>
            <div className="grafico" id="g-sem" />
          </div>
        </section>

        <footer>
          <span id="pie" />
          <span>Desarrollado por Siónica</span>
        </footer>
      </div>
    </div>
  );
}
