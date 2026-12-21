import Link from "next/link";
import { q } from "@/lib/db";
import { getBonos, getConfig, getSorteos, fmt, fecha, num, hoy, cuotasExigidas } from "@/lib/data";
import { Shell, Avisos, Estado } from "../ui";
import { Imprimir } from "../nav";

export const dynamic = "force-dynamic";

export default async function Informes({ searchParams }: { searchParams: Promise<any> }) {
  const [cfg, bonos, sorteos] = await Promise.all([getConfig(), getBonos(), getSorteos()]);
  const activos = bonos.filter((b) => !b.anulado);
  const recaudado = activos.reduce((a, b) => a + b.pagado, 0);
  const meta = activos.length * cfg.valor_bono;
  const exig = cuotasExigidas(sorteos);

  const porEstado = ["Pagado", "Al día", "Atrasado", "Anulado"].map((e) => {
    const l = bonos.filter((b) => b.estado === e);
    return { e, n: l.length, pagado: l.reduce((a, b) => a + b.pagado, 0), saldo: e === "Anulado" ? 0 : l.reduce((a, b) => a + b.saldo, 0) };
  });

  const vend = new Map<string, { n: number; pagado: number; saldo: number; atrasados: number }>();
  for (const b of activos) {
    const k = b.vendedor || "(Sin asignar)";
    const v = vend.get(k) || { n: 0, pagado: 0, saldo: 0, atrasados: 0 };
    v.n++; v.pagado += b.pagado; v.saldo += b.saldo; if (b.estado === "Atrasado") v.atrasados++;
    vend.set(k, v);
  }
  const vendedores = [...vend.entries()].sort((a, b) => b[1].pagado - a[1].pagado);

  const morosos = activos.filter((b) => b.estado === "Atrasado").sort((a, b) => b.valor_debido - a.valor_debido);
  const porMes = await q<{ mes: string; n: number; total: number }>(
    `SELECT to_char(fecha,'YYYY-MM') mes, count(*)::int n, SUM(valor)::int total FROM pagos WHERE NOT anulado GROUP BY 1 ORDER BY 1`
  );
  const porMetodo = await q<{ metodo: string; n: number; total: number }>(
    `SELECT metodo, count(*)::int n, SUM(valor)::int total FROM pagos WHERE NOT anulado GROUP BY 1 ORDER BY 3 DESC`
  );
  const premiosEntregados = sorteos.filter((s) => s.entregado).reduce((a, s) => a + s.premio, 0);
  const premiosTotal = sorteos.reduce((a, s) => a + s.premio, 0);
  const bitacora = await q("SELECT * FROM bitacora ORDER BY id DESC LIMIT 25");

  return (
    <Shell>
      <div className="cabecera">
        <div><h1>Informes</h1><p className="sub">Corte al {fecha(hoy())} · {cfg.parroquia}</p></div>
        <div className="acciones noprint">
          <a className="btn sec" href="/api/exportar?tipo=bonos">Bonos (CSV)</a>
          <a className="btn sec" href="/api/exportar?tipo=pagos">Pagos (CSV)</a>
          <a className="btn sec" href="/api/exportar?tipo=morosos">Atrasados (CSV)</a>
          <Imprimir />
        </div>
      </div>
      <Avisos sp={searchParams} />

      <div className="grid g4" style={{ marginBottom: 18 }}>
        <div className="kpi"><span>Recaudado</span><b>{fmt(recaudado)}</b></div>
        <div className="kpi"><span>Comprometido (bonos vendidos)</span><b>{fmt(meta)}</b></div>
        <div className="kpi"><span>Premios del año</span><b>{fmt(premiosTotal)}</b><small>Entregados: {fmt(premiosEntregados)}</small></div>
        <div className="kpi"><span>Balance proyectado</span><b>{fmt(meta - premiosTotal)}</b><small>Si se recauda todo lo comprometido</small></div>
      </div>

      <div className="grid g2">
        <div className="card tabla">
          <h2>Bonos por estado</h2>
          <table>
            <thead><tr><th>Estado</th><th className="c">Bonos</th><th className="r">Pagado</th><th className="r">Saldo</th></tr></thead>
            <tbody>
              {porEstado.map((x) => <tr key={x.e}><td><Estado e={x.e} /></td><td className="c">{x.n}</td><td className="r">{fmt(x.pagado)}</td><td className="r">{fmt(x.saldo)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="card tabla">
          <h2>Recaudo por medio de pago</h2>
          {porMetodo.length === 0 ? <p className="vacio">Sin pagos.</p> : (
            <table>
              <thead><tr><th>Medio</th><th className="c">Pagos</th><th className="r">Total</th></tr></thead>
              <tbody>{porMetodo.map((m) => <tr key={m.metodo}><td>{m.metodo}</td><td className="c">{m.n}</td><td className="r">{fmt(m.total)}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card tabla">
        <h2>Por vendedor / responsable</h2>
        {vendedores.length === 0 ? <p className="vacio">Sin bonos.</p> : (
          <table>
            <thead><tr><th>Vendedor</th><th className="c">Bonos</th><th className="c">Atrasados</th><th className="r">Recaudado</th><th className="r">Pendiente</th><th>Avance</th></tr></thead>
            <tbody>
              {vendedores.map(([k, v]) => (
                <tr key={k}>
                  <td><Link href={`/bonos?vendedor=${encodeURIComponent(k === "(Sin asignar)" ? "" : k)}`}>{k}</Link></td>
                  <td className="c">{v.n}</td><td className="c">{v.atrasados}</td>
                  <td className="r">{fmt(v.pagado)}</td><td className="r">{fmt(v.saldo)}</td>
                  <td style={{ minWidth: 120 }}><div className="progreso"><i style={{ width: `${(v.pagado / (v.n * cfg.valor_bono)) * 100}%` }} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card tabla" id="morosos">
        <h2>Bonos atrasados ({morosos.length}) · se exigen {exig} cuota(s) a hoy</h2>
        {morosos.length === 0 ? <p className="vacio">¡Todos los bonos están al día! 🙌</p> : (
          <table>
            <thead><tr><th>N.º</th><th>Titular</th><th>Teléfono</th><th>Vendedor</th><th className="c">Cuotas</th><th className="r">Debe para estar al día</th><th>Último pago</th></tr></thead>
            <tbody>
              {morosos.map((b) => (
                <tr key={b.id}>
                  <td><Link className="mono" href={`/bonos/${b.numero}`}>{num(b.numero)}</Link></td>
                  <td>{b.titular}</td>
                  <td>{b.telefono && <a target="_blank" href={`https://wa.me/57${b.telefono.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(`Hola ${b.titular.split(" ")[0]}, le saludamos de la ${cfg.parroquia}. Le recordamos que su bono N.º ${num(b.numero)} tiene ${b.cuotas_debidas} cuota(s) pendiente(s) por ${fmt(b.valor_debido)}. Póngase al día para participar en el próximo sorteo. ¡Dios le bendiga!`)}`}>{b.telefono}</a>}</td>
                  <td>{b.vendedor}</td>
                  <td className="c">{b.cuotas}/{exig}</td>
                  <td className="r"><b>{fmt(b.valor_debido)}</b></td>
                  <td>{fecha(b.ultimo_pago)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card tabla">
        <h2>Recaudo mensual</h2>
        {porMes.length === 0 ? <p className="vacio">Sin pagos.</p> : (
          <table>
            <thead><tr><th>Mes</th><th className="c">Pagos</th><th className="r">Total</th><th className="r">Acumulado</th></tr></thead>
            <tbody>
              {porMes.reduce<{ rows: React.ReactNode[]; acc: number }>((st, m) => {
                st.acc += m.total;
                st.rows.push(<tr key={m.mes}><td>{fecha(m.mes + "-01").replace(/^1 /, "")}</td><td className="c">{m.n}</td><td className="r">{fmt(m.total)}</td><td className="r">{fmt(st.acc)}</td></tr>);
                return st;
              }, { rows: [], acc: 0 }).rows}
            </tbody>
          </table>
        )}
      </div>

      <details className="card noprint">
        <summary>Bitácora de movimientos (últimos 25)</summary>
        <table style={{ marginTop: 10 }}>
          <tbody>{bitacora.map((x: any) => <tr key={x.id}><td style={{ whiteSpace: "nowrap" }}>{new Date(x.fecha).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</td><td>{x.usuario}</td><td>{x.accion}</td></tr>)}</tbody>
        </table>
      </details>
    </Shell>
  );
}
