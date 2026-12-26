import "./globals.css";
import type { Metadata, Viewport } from "next";
import { RegistrarSW } from "./pwa";

export const metadata: Metadata = {
  title: "Bonos · Parroquia Madre del Salvador",
  description: "Control del Bono de la Solidaridad Parroquial",
  applicationName: "Bonos MDS",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "Bonos MDS", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#17285e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}
