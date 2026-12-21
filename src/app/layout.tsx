import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bonos · Parroquia Madre del Salvador",
  description: "Control del Bono de la Solidaridad Parroquial",
  icons: { icon: "/logo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
