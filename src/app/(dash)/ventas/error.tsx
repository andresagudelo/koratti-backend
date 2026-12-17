"use client";

import { useEffect } from "react";

export default function VentasError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="app">
      <div className="sin-datos">
        <div style={{ textAlign: "center" }}>
          <p style={{ color: "var(--rojo-txt)", fontWeight: 700 }}>No se pudo cargar el tablero</p>
          <p style={{ marginTop: ".3rem" }}>Intenta de nuevo. Si sigue fallando, avisa al equipo de Siónica.</p>
          <button onClick={() => retry()} className="tab on" style={{ marginTop: "1rem", border: 0, cursor: "pointer" }}>
            Reintentar
          </button>
        </div>
      </div>
    </div>
  );
}
