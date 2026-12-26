import Link from "next/link";
import { getBonos, getConfig, getSorteos, habilesEnSorteo, fmt, fecha, num, hoy } from "@/lib/data";
import { mensaje, telefonoWa } from "@/lib/mensajes";
import { Shell, Avisos, BotonWa, Estado } from "../ui";

export const dynamic = "force-dynamic";

export default async function Recordatorios({ searchParams }: { searchParams: Promise<any> }) {
  const sp = await searchParams;
  const vista = sp.ver === "atrasados" ? "atrasados" : "sorteo";
  const [cfg, sorteos, bonos] = await Promise.all([getConfig(), getSorteos(), getBonos()]);
  const h = hoy();
  const proximo = sorteos.find((x) => x.fecha >= h) ?? null;
  const habiles = proximo ? await habilesEnSorteo(proximo, cfg) : new Set<number>();
  const activos = bonos.filter((b) => !b.anulado);
  const noJuegan = activos.filter((b) => proximo && !habiles.has(b.id));
  const atrasados = activos.filter((b) => b.estado === "Atrasado").sort((a, b) => b.valor_debido - a.valor_debido);
  const lista = vista === "atrasados" ? atrasados : noJuegan;
  const tipo = vista === "atrasados" ? "atrasado" : "recordatorio";
  const dias = proximo ? Math.round((Date.parse(proximo.fecha) - Date.parse(h)) / 864e5) : 0;
  const ejemplo = lista[0] ? mensaje(tipo, lista[0], cfg, proximo).texto : "";

  return (
    <Shell>
      <div className="cabecera">
        <div>
          <h1>Recordatorios por WhatsApp</h1>
          <p className="sub">Pulse el botón de cada persona: se abre WhatsApp con el mensaje listo y usted lo envía.</p>
        </div>
        <Link className="btn sec" href="/configuracion#mensajes">Editar textos</Link>
      </div>
      <Avisos sp={searchParams} />

      <div className="grid g3" style={{ marginBottom: 18 }}>
        <div className="kpi"><span>Próximo sorteo</span><b>{proximo ? fecha(proximo.fecha) : "—"}</b><small>{proximo ? `${proximo.tipo} · ${fmt(proximo.premio)} · en ${dias} días` : "No hay sorteos pendientes"}</small></div>
        <Link href="/recordatorios" className="kpi" style={vista === "sorteo" ? { borderTopColor: "var(--azul)", background: "#f3f5fb" } : {}}>
          <span>No jugarían el próximo sorteo</span><b>{noJuegan.length}</b><small>Mensaje: Recordatorio de pago</small>
        </Link>
        <Link href="/recordatorios?ver=atrasados" className="kpi" style={vista === "atrasados" ? { borderTopColor: "var(--rojo)", background: "#fdf3f2" } : { borderTopColor: "var(--rojo)" }}>
          <span>Bonos atrasados</span><b>{atrasados.length}</b><small>Mensaje: Bono atrasado</small>
        </Link>
      </div>

      <div className="card tabla">
        <h2>{vista === "atrasados" ? "Bonos atrasados" : `Les falta pagar para jugar el ${proximo ? fecha(proximo.fecha) : "próximo sorteo"}`} ({lista.length})</h2>
        {lista.length === 0 ? <p className="vacio">{vista === "atrasados" ? "No hay bonos atrasados. 🙌" : "Todos los bonos juegan el próximo sorteo. 🙌"}</p> : (
          <table>
            <thead><tr><th>N.º</th><th>Titular</th><th>Celular</th><th className="c m-ocultar">Cuotas</th><th className="r">{vista === "atrasados" ? "Debe" : "Saldo"}</th><th className="m-ocultar">Estado</th><th></th></tr></thead>
            <tbody>
              {lista.map((b) => {
                const m = mensaje(tipo, b, cfg, proximo);
                return (
                  <tr key={b.id}>
                    <td><Link className="mono" href={`/bonos/${b.numero}`}>{num(b.numero)}</Link></td>
                    <td>{b.titular}<br /><small style={{ color: "var(--suave)" }}>{b.vendedor}</small></td>
                    <td>{telefonoWa(b.telefono) ? b.telefono : <span className="badge b-no">{b.telefono ? "Inválido" : "Sin celular"}</span>}</td>
                    <td className="c m-ocultar">{b.cuotas}/{cfg.num_cuotas}</td>
                    <td className="r"><b>{fmt(vista === "atrasados" ? b.valor_debido : b.saldo)}</b></td>
                    <td className="m-ocultar"><Estado e={b.estado} /></td>
                    <td className="r"><BotonWa chico oro url={m.url} texto="Enviar" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {ejemplo && (
        <div className="card">
          <h2>Así se ve el mensaje (ejemplo con el bono {num(lista[0].numero)})</h2>
          <div className="vista">{ejemplo}</div>
        </div>
      )}
    </Shell>
  );
}
