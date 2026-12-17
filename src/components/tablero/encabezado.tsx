import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { esUsuarioTv } from "@/lib/sesion";

type Props = {
  titulo: string;
  activo: "ventas" | "finanzas";
  email?: string;
  children?: React.ReactNode; // chips u otros filtros a la derecha
};

export function Encabezado({ titulo, activo, email, children }: Props) {
  return (
    <header>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/koratti-logo.png" alt="Koratti" />
      <div className="titulo">
        <h1>{titulo}</h1>
        <p id="subtitulo" />
      </div>
      <nav className="tabs" aria-label="Tableros">
        <Link className={`tab ${activo === "ventas" ? "on" : ""}`} href="/ventas" aria-current={activo === "ventas" ? "page" : undefined}>
          Ventas
        </Link>
        {!esUsuarioTv({ email }) && <Link className={`tab ${activo === "finanzas" ? "on" : ""}`} href="/finanzas" aria-current={activo === "finanzas" ? "page" : undefined}>
          Finanzas
        </Link>}
      </nav>
      {children}
      <form action={signOut} className="usuario">
        {email && <span>{email}</span>}
        <button type="submit">Salir</button>
      </form>
    </header>
  );
}
