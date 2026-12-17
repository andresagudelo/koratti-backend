// Las páginas de tablero validan la sesión al cargar sus datos (y el proxy protege las rutas).
export default function DashLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
