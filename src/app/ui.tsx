import { sesion } from "@/lib/session";
import { getConfig } from "@/lib/data";
import { logout } from "./actions";
import Nav from "./nav";

export async function Shell({ children }: { children: React.ReactNode }) {
  const [s, cfg] = await Promise.all([sesion(), getConfig()]);
  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <img src="/logo.png" alt="" />
          <div>
            <b>{cfg.parroquia}</b>
            <small>{cfg.nombre_bono} {cfg.anio}</small>
          </div>
        </div>
        <Nav admin={s.rol === "admin"} />
        <div className="user">
          <span>{s.nombre} · {s.rol === "admin" ? "Administrador" : "Operador"}</span>
          <form action={logout}><button>Cerrar sesión</button></form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

export async function Avisos({ sp }: { sp: Promise<Record<string, string | undefined>> }) {
  const p = await sp;
  return (
    <>
      {p.ok && <div className="alerta ok">✓ {p.ok}</div>}
      {p.error && <div className="alerta error">⚠ {p.error}</div>}
    </>
  );
}

export function Estado({ e }: { e: string }) {
  return <span className={`badge b-${slug(e)}`}>{e}</span>;
}

export const slug = (e: string) => e.normalize("NFD").replace(/[^A-Za-z]/g, "");
