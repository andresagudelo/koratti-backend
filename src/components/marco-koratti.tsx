import Image from "next/image";

export function MarcoKoratti({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-k-fondo px-4 py-10">
      <div className="w-full max-w-[25rem] overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(16,40,60,.06),0_12px_32px_rgba(16,40,60,.08)]">
        <div className="h-1.5 bg-gradient-to-r from-k-azul-osc via-k-azul to-k-lima" />
        <div className="px-8 pb-8 pt-7">
          <Image src="/koratti-logo.png" alt="Koratti" width={420} height={231} priority className="mx-auto h-20 w-auto" />
          {children}
        </div>
      </div>
      <p className="mt-6 text-[.8rem] text-k-gris-claro">Desarrollado por Siónica</p>
    </main>
  );
}
