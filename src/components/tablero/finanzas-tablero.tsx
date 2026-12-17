"use client";

import { useEffect } from "react";
import type { DatosFinanzas } from "@/lib/tablero-finanzas";
import { montarFinanzas } from "./finanzas-graficos";
import { Encabezado } from "./encabezado";

export function FinanzasTablero({ datos, email, provisional }: { datos: DatosFinanzas; email?: string; provisional?: string }) {
  useEffect(() => montarFinanzas(datos), [datos]);

  return (
    <div className="tf">
      <div className="app">
        <Encabezado titulo="Tablero financiero" activo="finanzas" email={email}>
          {provisional && (
            <div className="filtros">
              <div className="chip" title="Las ventas, las formas de pago y el crédito ya salen de Supabase. Compras, gastos y proveedores se reemplazan cuando estén cargados en Supabase">

                <span className="prov">{provisional}</span>
              </div>
            </div>
          )}
        </Encabezado>

        <nav className="periodos" id="periodos" aria-label="Periodo" />

        <section className="kpis" id="kpis" />

        <section className="fila f-a">
          <div className="card">
            <h2>Venta del mes frente a la meta <span>sin IVA, sin envíos ni apoyo publicitario · clic en un mes para verlo</span></h2>
            <div className="grafico" id="g-meses" />
            <div className="leyenda"><i className="lg rojo" />Menos del 80 %<i className="lg ambar" />Del 80 al 90 %<i className="lg verde" />90 % o más</div>
          </div>
          <div className="card">
            <h2>Formas de pago <span>ventas con IVA</span></h2>
            <div className="grafico" id="g-fp" />
          </div>
        </section>

        <section className="fila f-b">
          <div className="card">
            <h2>Entradas y salidas por mes <span className="prov">estimado</span></h2>
            <div className="grafico" id="g-flujo" />
            <p className="nota">Calculado con la facturación del mes: ventas de contado y a crédito contra compras y gastos. Cuando carguemos los recibos de caja y de pago queda el flujo real, con el formato que envíe Luisa.</p>
          </div>
          <div className="card">
            <h2>Compras y ventas por marca <span>sin IVA · meta de compra pendiente</span></h2>
            <div className="grafico" id="g-marcas" />
            <div className="leyenda"><i className="lg azul" />Ventas<i className="lg lima" />Compras</div>
          </div>
        </section>

        <section className="fila f-c">
          <div className="card">
            <h2>Ventas por segmento <span id="sub-seg" /></h2>
            <div className="grafico" id="g-seg" />
          </div>
          <div className="card">
            <h2>Ventas por categoría <span id="sub-cat" /></h2>
            <div className="grafico" id="g-cat" />
          </div>
          <div className="card">
            <h2>Ventas por canal de origen <span>clic para ver sus segmentos</span></h2>
            <div className="grafico" id="g-canal" />
            <p className="nota">Origen según el 2.º dígito de la sucursal (manual de codificación de clientes). Los clientes creados en Siigo antes de junio con código de tres dígitos iguales (111, 333, 666…) conservan el código anterior y no tienen origen; 001 es Grupo H.</p>
          </div>
        </section>

        <section className="fila f-c">
          <div className="card">
            <h2>Gastos por concepto <span>documentos soporte y facturas de gasto</span></h2>
            <div className="grafico" id="g-gastos" />
          </div>
          <div className="card">
            <h2>Principales proveedores <span>% de las compras sin IVA</span></h2>
            <div className="grafico" id="g-prov" />
          </div>
          <div className="card">
            <h2>Clientes con más venta a crédito <span>con IVA</span></h2>
            <ul className="lista" id="l-cred" />
          </div>
        </section>

        <footer>
          <span id="pie" />
          <span>Desarrollado por Siónica</span>
        </footer>
      </div>

      <div className="velo" id="velo" />
      <aside className="detalle" id="detalle" aria-hidden="true">
        <div className="det-cab">
          <h3 id="det-titulo" />
          <button className="cerrar" id="det-cerrar" aria-label="Cerrar">×</button>
        </div>
        <div className="det-cuerpo" id="det-cuerpo" />
      </aside>
    </div>
  );
}
