import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "TurnoFlow — Gestión de Turnos, Clientes y Cobros",
  description:
    "Plataforma SaaS multi-rubro para profesionales independientes y PyMEs. Reservas online, agenda sin superposiciones y control de ingresos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={inter.variable}>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
