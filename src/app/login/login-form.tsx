"use client";

import { useActionState, useState } from "react";
import { signIn, resetPassword, type LoginState } from "./actions";

export const inputKoratti =
  "mt-1.5 w-full rounded-[10px] border border-k-linea bg-white px-3.5 py-2.5 text-[.95rem] text-k-tinta outline-none transition placeholder:text-k-gris-claro focus:border-k-azul focus:ring-3 focus:ring-k-azul-claro";
export const botonKoratti =
  "w-full rounded-full bg-k-azul py-2.5 text-[.95rem] font-semibold text-white transition hover:bg-k-azul-osc disabled:opacity-60";
const enlace = "w-full text-[.85rem] font-medium text-k-azul hover:text-k-azul-osc";
const etiqueta = "block text-[.8rem] font-semibold uppercase tracking-[.04em] text-k-gris";

export function LoginForm({ next, aviso }: { next: string; aviso?: string }) {
  const [modo, setModo] = useState<"login" | "reset">("login");
  const [loginState, loginAction, loginPending] = useActionState<LoginState, FormData>(signIn, {});
  const [resetState, resetAction, resetPending] = useActionState<LoginState, FormData>(resetPassword, {});

  if (modo === "reset") {
    return (
      <form action={resetAction} className="mt-6 space-y-4">
        <p className="text-[.9rem] text-k-gris">Te enviamos un enlace para crear una contraseña nueva.</p>
        <label className={etiqueta}>
          Correo
          <input name="email" type="email" required autoComplete="email" className={inputKoratti} />
        </label>
        {resetState.error && <p className="text-[.85rem] text-k-rojo">{resetState.error}</p>}
        {resetState.ok && <p className="rounded-lg bg-k-lima-claro px-3 py-2 text-[.85rem] text-[#5f6b0c]">{resetState.ok}</p>}
        <button disabled={resetPending} className={botonKoratti}>
          {resetPending ? "Enviando..." : "Enviar enlace"}
        </button>
        <button type="button" onClick={() => setModo("login")} className={enlace}>
          Volver a ingresar
        </button>
      </form>
    );
  }

  return (
    <form action={loginAction} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className={etiqueta}>
        Correo
        <input name="email" type="email" required autoComplete="email" className={inputKoratti} />
      </label>
      <label className={etiqueta}>
        Contraseña
        <input name="password" type="password" required autoComplete="current-password" className={inputKoratti} />
      </label>
      {aviso && !loginState.error && <p role="status" className="rounded-lg bg-k-fondo px-3 py-2 text-[.85rem] text-k-tinta">{aviso}</p>}
      {loginState.error && <p className="text-[.85rem] text-k-rojo">{loginState.error}</p>}
      <button disabled={loginPending} className={botonKoratti}>
        {loginPending ? "Ingresando..." : "Ingresar"}
      </button>
      <button type="button" onClick={() => setModo("reset")} className={enlace}>
        Olvidé mi contraseña
      </button>
    </form>
  );
}
