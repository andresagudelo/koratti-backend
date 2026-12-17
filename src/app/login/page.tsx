import { Suspense } from "react";
import { MarcoKoratti } from "@/components/marco-koratti";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar · Koratti" };

async function LoginFormConDestino({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <LoginForm next={next ?? "/ventas"} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <MarcoKoratti>
      <h1 className="mt-6 text-center text-[1.35rem] font-bold text-k-tinta">Tableros de Koratti</h1>
      <p className="mt-1 text-center text-[.9rem] text-k-gris">Ingresa con tu correo y contraseña</p>
      <Suspense fallback={<LoginForm next="/ventas" />}>
        <LoginFormConDestino searchParams={searchParams} />
      </Suspense>
    </MarcoKoratti>
  );
}
