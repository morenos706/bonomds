import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bonos · Parroquia Madre del Salvador",
    short_name: "Bonos MDS",
    description: "Control del Bono de la Solidaridad Parroquial",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#17285e",
    theme_color: "#17285e",
    lang: "es-CO",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Registrar pago", short_name: "Pago", url: "/pagos", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Nuevo bono", short_name: "Bono", url: "/bonos/nuevo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Recordatorios WhatsApp", short_name: "WhatsApp", url: "/recordatorios", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
