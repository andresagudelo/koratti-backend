"use client";

import { useActionState } from "react";
import { updatePassword } from "./actions";
import { MarcoKoratti } from "@/components/marco-koratti";
import { botonKoratti, inputKoratti } from "@/app/login/login-form";

const etiqueta = "block text-[.8rem] font-semibold uppercase tracking-[.04em] text-k-gris";

export default function ActualizarClave() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return (
    <MarcoKoratti>
      <h1 className="mt-6 text-center text-[1.35rem] font-bold text-k-tinta">Crea tu contraseña</h1>
      <p className="mt-1 text-center text-[.9rem] text-k-gris">Mínimo 10 caracteres</p>
      <form action={action} className="mt-6 space-y-4">
        <label className={etiqueta}>
          Nueva contraseña
          <input name="password" type="password" required autoComplete="new-password" className={inputKoratti} />
        </label>
        <label className={etiqueta}>
          Repítela
          <input name="confirm" type="password" required autoComplete="new-password" className={inputKoratti} />
        </label>
        {state.error && <p className="text-[.85rem] text-k-rojo">{state.error}</p>}
        <button disabled={pending} className={botonKoratti}>
          {pending ? "Guardando..." : "Guardar"}
        </button>
      </form>
    </MarcoKoratti>
  );
}
