"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Nav({ admin }: { admin: boolean }) {
  const p = usePathname();
  const items = [
    ["/", "Inicio"], ["/bonos", "Bonos"], ["/pagos", "Pagos"], ["/sorteos", "Sorteos"],
    ["/recordatorios", "WhatsApp"], ["/informes", "Informes"], ["/configuracion", admin ? "Configuración" : "Mi cuenta"],
  ];
  return (
    <nav className="nav">
      {items.map(([href, l]) => (
        <Link key={href} href={href} className={(href === "/" ? p === "/" : p.startsWith(href)) ? "on" : ""}>{l}</Link>
      ))}
    </nav>
  );
}

export function Imprimir({ texto = "Imprimir" }: { texto?: string }) {
  return <button className="btn sec noprint" onClick={() => window.print()}>{texto}</button>;
}
