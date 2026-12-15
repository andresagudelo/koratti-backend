"use client";

import { useActionState, useState } from "react";
import { signIn, resetPassword, type LoginState } from "./actions";

const input =
  "mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900";

export function LoginForm({ next }: { next: string }) {
  const [modo, setModo] = useState<"login" | "reset">("login");
  const [loginState, loginAction, loginPending] = useActionState<LoginState, FormData>(signIn, {});
  const [resetState, resetAction, resetPending] = useActionState<LoginState, FormData>(resetPassword, {});

  if (modo === "reset") {
    return (
      <form action={resetAction} className="mt-6 space-y-4">
        <label className="block text-sm text-zinc-700">
          Correo
          <input name="email" type="email" required autoComplete="email" className={input} />
        </label>
        {resetState.error && <p className="text-sm text-red-600">{resetState.error}</p>}
        {resetState.ok && <p className="text-sm text-emerald-700">{resetState.ok}</p>}
        <button disabled={resetPending} className="w-full rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white disabled:opacity-50">
          {resetPending ? "Enviando..." : "Enviar enlace"}
        </button>
        <button type="button" onClick={() => setModo("login")} className="w-full text-sm text-zinc-500 hover:text-zinc-900">
          Volver
        </button>
      </form>
    );
  }

  return (
    <form action={loginAction} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm text-zinc-700">
        Correo
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      <label className="block text-sm text-zinc-700">
        Contraseña
        <input name="password" type="password" required autoComplete="current-password" className={input} />
      </label>
      {loginState.error && <p className="text-sm text-red-600">{loginState.error}</p>}
      <button disabled={loginPending} className="w-full rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white disabled:opacity-50">
        {loginPending ? "Ingresando..." : "Ingresar"}
      </button>
      <button type="button" onClick={() => setModo("reset")} className="w-full text-sm text-zinc-500 hover:text-zinc-900">
        Olvidé mi contraseña
      </button>
    </form>
  );
}
