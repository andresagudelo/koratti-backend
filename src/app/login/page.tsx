import { Suspense } from "react";
import { MarcoKoratti } from "@/components/marco-koratti";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar · Koratti" };

type Params = { next?: string; error?: string };

async function LoginFormConDestino({ searchParams }: { searchParams: Promise<Params> }) {
  const { next, error } = await searchParams;
  return <LoginForm next={next ?? "/ventas"} aviso={error === "sesion" ? "Tu sesión expiró. Ingresa de nuevo." : undefined} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <MarcoKoratti>
      <h1 className="sr-only">Ingresar a Koratti</h1>
      <p className="mt-5 text-center text-[.9rem] text-k-gris">Ingresa con tu correo y contraseña</p>
      <Suspense fallback={<LoginForm next="/ventas" />}>
        <LoginFormConDestino searchParams={searchParams} />
      </Suspense>
    </MarcoKoratti>
  );
}
