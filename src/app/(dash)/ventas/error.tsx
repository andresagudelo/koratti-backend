"use client";

import { useEffect } from "react";

export default function VentasError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="rounded-2xl border border-red-200 bg-white p-6">
      <h2 className="text-sm font-medium text-red-700">No se pudieron cargar las ventas</h2>
      <p className="mt-1 text-sm text-zinc-500">Intenta de nuevo. Si sigue fallando, avisa al equipo de Siónica.</p>
      <button onClick={() => retry()} className="mt-4 rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-white">
        Reintentar
      </button>
    </div>
  );
}
