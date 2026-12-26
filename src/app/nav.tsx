"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "./actions";
import { InstalarApp } from "./pwa";

const I = {
  inicio: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  bonos: "M4 6h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4V7a1 1 0 0 1 1-1Zm6 0v12",
  pago: "M12 5v14M5 12h14",
  wa: "M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z",
  mas: "M4 7h16M4 12h16M4 17h16",
};
const Ico = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** Menú inferior para celular (como una app). */
export function TabBar({ admin, nombre }: { admin: boolean; nombre: string }) {
  const p = usePathname();
  const [abierto, setAbierto] = useState(false);
  useEffect(() => setAbierto(false), [p]);
  const on = (h: string) => (h === "/" ? p === "/" : p.startsWith(h));
  const masActivo = ["/sorteos", "/informes", "/configuracion"].some((h) => p.startsWith(h));
  return (
    <>
      <nav className="tabbar">
        <Link href="/" className={on("/") ? "on" : ""}><Ico d={I.inicio} />Inicio</Link>
        <Link href="/bonos" className={on("/bonos") ? "on" : ""}><Ico d={I.bonos} />Bonos</Link>
        <Link href="/pagos" className={`centro ${on("/pagos") ? "on" : ""}`}><span><Ico d={I.pago} /></span>Pago</Link>
        <Link href="/recordatorios" className={on("/recordatorios") ? "on" : ""}><Ico d={I.wa} />WhatsApp</Link>
        <button type="button" className={masActivo || abierto ? "on" : ""} onClick={() => setAbierto(true)}><Ico d={I.mas} />Más</button>
      </nav>
      {abierto && (
        <div className="hoja-fondo" onClick={() => setAbierto(false)}>
          <div className="hoja" onClick={(e) => e.stopPropagation()}>
            <div className="hoja-asa" />
            <Link href="/bonos/nuevo">➕ Nuevo bono</Link>
            <Link href="/sorteos">🎟️ Sorteos</Link>
            <Link href="/informes">📊 Informes</Link>
            <Link href="/configuracion">⚙️ {admin ? "Configuración" : "Mi cuenta"}</Link>
            <InstalarApp claro />
            <form action={logout}><button className="salir">Cerrar sesión · {nombre}</button></form>
          </div>
        </div>
      )}
    </>
  );
}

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
