"use client";

import { useEffect } from "react";

// En Next 16 el error boundary recibe `retry` (no `reset`): ver node_modules/next/dist/docs/app/api-reference/file-conventions/error.md
export default function FinanzasError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="app">
      <div className="sin-datos">
        <div style={{ textAlign: "center" }}>
          <p style={{ color: "var(--rojo-txt)", fontWeight: 700 }}>No se pudo cargar el tablero financiero</p>
          <p style={{ marginTop: ".3rem" }}>Intenta de nuevo. Si sigue fallando, avisa al equipo de Siónica.</p>
          <button onClick={() => retry()} className="tab on" style={{ marginTop: "1rem", border: 0, cursor: "pointer" }}>
            Reintentar
          </button>
        </div>
      </div>
    </div>
  );
}
