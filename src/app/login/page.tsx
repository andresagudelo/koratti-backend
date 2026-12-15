import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar · Koratti" };

async function LoginFormConDestino({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <LoginForm next={next ?? "/ventas"} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-zinc-900">Koratti</h1>
        <p className="mt-1 text-sm text-zinc-500">Tablero de ventas</p>
        <Suspense fallback={<LoginForm next="/ventas" />}>
          <LoginFormConDestino searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
