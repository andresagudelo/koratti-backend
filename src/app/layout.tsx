import type { Metadata } from "next";
import "./globals.css";
import "./tableros.css";

export const metadata: Metadata = {
  title: "Koratti",
  description: "Tableros de ventas y finanzas de Koratti",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
