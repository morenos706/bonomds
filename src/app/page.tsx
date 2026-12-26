import Link from "next/link";
import { q } from "@/lib/db";
import { getBonos, getConfig, getSorteos, fmt, fecha, num, hoy, cuotasExigidas } from "@/lib/data";
import { Shell, Avisos, Estado } from "./ui";

export const dynamic = "force-dynamic";

export default async function Inicio({ searchParams }: { searchParams: Promise<any> }) {
  const [cfg, bonos, sorteos] = await Promise.all([getConfig(), getBonos(), getSorteos()]);
  const activos = bonos.filter((b) => !b.anulado);
  const recaudado = activos.reduce((a, b) => a + b.pagado, 0);
  const meta = activos.length * cfg.valor_bono;
  const total = cfg.numero_max - cfg.numero_min + 1;
  const cuenta = (e: string) => activos.filter((b) => b.estado === e).length;
  const h = hoy();
  const proximo = sorteos.find((s) => s.fecha >= h);
  const dias = proximo ? Math.round((Date.parse(proximo.fecha) - Date.parse(h)) / 864e5) : 0;
  const porMes = await q<{ mes: string; total: number }>(
    `SELECT to_char(fecha,'YYYY-MM') AS mes, SUM(valor)::int AS total FROM pagos WHERE NOT anulado
      GROUP BY 1 ORDER BY 1 DESC LIMIT 12`
  );
  porMes.reverse();
  const max = Math.max(1, ...porMes.map((m) => m.total));
  const ultimos = await q(
    `SELECT p.*, b.numero, b.titular FROM pagos p JOIN bonos b ON b.id=p.bono_id ORDER BY p.creado DESC LIMIT 8`
  );
  const meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

  return (
    <Shell>
      <div className="cabecera">
        <div>
          <h1>{cfg.nombre_bono} {cfg.anio}</h1>
          <p className="sub">Resumen al {fecha(h)} · Bono de {fmt(cfg.valor_bono)} en {cfg.num_cuotas} cuotas de {fmt(cfg.valor_bono / cfg.num_cuotas)}</p>
        </div>
        <div className="acciones">
          <Link className="btn oro" href="/pagos">+ Registrar pago</Link>
          <Link className="btn" href="/bonos/nuevo">+ Nuevo bono</Link>
        </div>
      </div>
      <Avisos sp={searchParams} />

      <div className="grid g4" style={{ marginBottom: 18 }}>
        <div className="kpi"><span>Bonos vendidos</span><b>{activos.length}</b><small>de {total} · {total - bonos.length} disponibles</small></div>
        <div className="kpi"><span>Recaudado</span><b>{fmt(recaudado)}</b><small>{meta ? Math.round((recaudado / meta) * 100) : 0}% de lo comprometido</small></div>
        <div className="kpi"><span>Por recaudar</span><b>{fmt(meta - recaudado)}</b><small>Meta: {fmt(meta)}</small></div>
        <div className="kpi"><span>Próximo sorteo</span><b>{proximo ? fecha(proximo.fecha) : "—"}</b>
          <small>{proximo ? `${proximo.tipo} · ${fmt(proximo.premio)} · ${dias === 0 ? "¡hoy!" : `en ${dias} días`}` : "No hay sorteos pendientes"}</small></div>
      </div>

      <div className="grid g3 m3" style={{ marginBottom: 18 }}>
        <Link href="/bonos?estado=Pagado" className="kpi" style={{ borderTopColor: "var(--azul)" }}><span>Pagados totalmente</span><b>{cuenta("Pagado")}</b></Link>
        <Link href="/bonos?estado=Al día" className="kpi" style={{ borderTopColor: "var(--verde)" }}><span>Al día</span><b>{cuenta("Al día")}</b></Link>
        <Link href="/informes#morosos" className="kpi" style={{ borderTopColor: "var(--rojo)" }}><span>Atrasados</span><b>{cuenta("Atrasado")}</b>
          <small>Se exigen {cuotasExigidas(sorteos)} cuota(s) a hoy</small></Link>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>Recaudo por mes</h2>
          {porMes.length === 0 ? <p className="vacio">Aún no hay pagos registrados.</p> : (
            <div className="barras">
              {porMes.map((m) => (
                <div className="barra" key={m.mes}>
                  <em>{m.total >= 1e6 ? (m.total / 1e6).toFixed(1) + "M" : Math.round(m.total / 1000) + "k"}</em>
                  <i style={{ height: `${(m.total / max) * 100}%` }} />
                  {meses[Number(m.mes.slice(5)) - 1]} {m.mes.slice(2, 4)}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <h2>Últimos pagos</h2>
          {ultimos.length === 0 ? <p className="vacio">Sin pagos todavía.</p> : (
            <table><tbody>
              {ultimos.map((p: any) => (
                <tr key={p.id} style={p.anulado ? { opacity: .45, textDecoration: "line-through" } : {}}>
                  <td><Link className="mono" href={`/bonos/${p.numero}`}>{num(p.numero)}</Link></td>
                  <td>{p.titular}<br /><small style={{ color: "var(--suave)" }}>{fecha(p.fecha)} · {p.metodo}</small></td>
                  <td className="r"><b>{fmt(p.valor)}</b></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
      </div>

      <div className="card">
        <div className="cabecera" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>Tablero de números</h2>
          <div className="acciones" style={{ fontSize: ".8rem" }}>
            <Estado e="Pagado" /><Estado e="Al día" /><Estado e="Atrasado" /><span className="badge t-libre">Disponible</span>
          </div>
        </div>
        <Tablero cfg={cfg} bonos={bonos} />
      </div>
    </Shell>
  );
}

function Tablero({ cfg, bonos }: { cfg: any; bonos: any[] }) {
  const mapa = new Map(bonos.map((b) => [b.numero, b]));
  const celdas = [];
  for (let i = cfg.numero_min; i <= cfg.numero_max; i++) {
    const b = mapa.get(i);
    const cls = b ? "t-" + b.estado.normalize("NFD").replace(/[^A-Za-z]/g, "") : "t-libre";
    celdas.push(
      <a key={i} className={cls} href={b ? `/bonos/${i}` : `/bonos/nuevo?numero=${i}`} title={b ? `${b.titular} · ${b.estado}` : "Disponible"}>
        {num(i)}
      </a>
    );
  }
  return <div className="tablero">{celdas}</div>;
}
