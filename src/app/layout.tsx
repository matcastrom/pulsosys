import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PulsoSys | Monitorización para SysAdmins",
  description: "Panel de monitorización de servicios e incidentes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
