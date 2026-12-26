import Link from "next/link";
import { q } from "@/lib/db";
import { getConfig, getBonos, getSorteos, fmt, fecha, num, hoy, valorCuota } from "@/lib/data";
import { mensaje } from "@/lib/mensajes";
import { registrarPago } from "../actions";
import { Shell, Avisos, BotonWa } from "../ui";

export const dynamic = "force-dynamic";

export default async function Pagos({ searchParams }: { searchParams: Promise<any> }) {
  const sp = await searchParams;
  const h = hoy();
  const desde = sp.desde || h.slice(0, 8) + "01";
  const hasta = sp.hasta || h;
  const cfg = await getConfig();
  const pagos = await q(
    `SELECT p.*, b.numero, b.titular FROM pagos p JOIN bonos b ON b.id=p.bono_id
      WHERE p.fecha BETWEEN $1 AND $2 ${sp.metodo ? "AND p.metodo=$3" : ""} ORDER BY p.fecha DESC, p.id DESC`,
    sp.metodo ? [desde, hasta, sp.metodo] : [desde, hasta]
  );
  const validos = pagos.filter((p: any) => !p.anulado);
  const total = validos.reduce((a: number, p: any) => a + p.valor, 0);
  let aviso: { url: string | null; valor: number; id: number; titular: string } | null = null;
  if (sp.recibo) {
    const pr = await q("SELECT * FROM pagos WHERE id=$1", [Number(sp.recibo)]);
    if (pr[0]) {
      const [[bo], sorteos] = await Promise.all([getBonos("WHERE b.id=$1", [pr[0].bono_id]), getSorteos()]);
      const prox = sorteos.find((x) => x.fecha >= h) ?? null;
      aviso = { url: mensaje("pago", bo, cfg, prox, pr[0]).url, valor: pr[0].valor, id: pr[0].id, titular: bo.titular };
    }
  }
  const porMetodo: Record<string, number> = {};
  validos.forEach((p: any) => (porMetodo[p.metodo] = (porMetodo[p.metodo] || 0) + p.valor));

  return (
    <Shell>
      <h1>Pagos</h1>
      <p className="sub">Registre cuotas recibidas y consulte el recaudo por fechas.</p>
      <Avisos sp={searchParams} />
      {aviso && (
        <div className="card acciones" style={{ background: "#eef8e8", borderColor: "#cfe9bf" }}>
          <b style={{ color: "var(--verde)" }}>¿Enviar el agradecimiento a {aviso.titular} por {fmt(aviso.valor)}?</b>
          <BotonWa oro url={aviso.url} texto="Enviar gracias por WhatsApp" />
          <Link className="btn sec" href={`/recibo/${aviso.id}`}>Ver / imprimir recibo</Link>
        </div>
      )}

      <div className="card" style={{ borderLeft: "4px solid var(--oro)" }}>
        <h2>Registro rápido de pago</h2>
        <form className="fila" action={registrarPago}>
          <label>N.º de bono<input name="numero" type="number" min={cfg.numero_min} max={cfg.numero_max} required autoFocus /></label>
          <label>Valor<input name="valor" type="number" min={1} step="any" defaultValue={valorCuota(cfg)} required /></label>
          <label>Fecha<input name="fecha" type="date" defaultValue={h} /></label>
          <label>Medio<select name="metodo"><option>Efectivo</option><option>Transferencia</option><option>Nequi</option><option>Daviplata</option><option>Consignación</option></select></label>
          <label>Referencia<input name="referencia" /></label>
          <button className="btn oro">Registrar pago</button>
        </form>
      </div>

      <form className="card fila" method="get">
        <label>Desde<input type="date" name="desde" defaultValue={desde} /></label>
        <label>Hasta<input type="date" name="hasta" defaultValue={hasta} /></label>
        <label>Medio
          <select name="metodo" defaultValue={sp.metodo ?? ""}>
            <option value="">Todos</option>
            <option>Efectivo</option><option>Transferencia</option><option>Nequi</option><option>Daviplata</option><option>Consignación</option>
          </select>
        </label>
        <div className="acciones">
          <button className="btn">Consultar</button>
          <a className="btn sec" href={`/api/exportar?tipo=pagos&desde=${desde}&hasta=${hasta}`}>CSV</a>
        </div>
      </form>

      <div className="grid g4" style={{ marginBottom: 18 }}>
        <div className="kpi"><span>Total del periodo</span><b>{fmt(total)}</b><small>{validos.length} pagos</small></div>
        {Object.entries(porMetodo).map(([m, v]) => <div className="kpi" key={m}><span>{m}</span><b>{fmt(v)}</b></div>)}
      </div>

      <div className="card tabla">
        {pagos.length === 0 ? <p className="vacio">No hay pagos entre {fecha(desde)} y {fecha(hasta)}.</p> : (
          <table>
            <thead><tr><th>Recibo</th><th>Fecha</th><th>Bono</th><th className="m-ocultar">Titular</th><th className="m-ocultar">Medio</th><th className="m-ocultar">Registró</th><th className="r">Valor</th></tr></thead>
            <tbody>
              {pagos.map((p: any) => (
                <tr key={p.id} style={p.anulado ? { opacity: .45, textDecoration: "line-through" } : {}}>
                  <td><Link href={`/recibo/${p.id}`}>#{p.id}</Link></td>
                  <td>{fecha(p.fecha)}</td>
                  <td><Link className="mono" href={`/bonos/${p.numero}`}>{num(p.numero)}</Link></td>
                  <td className="m-ocultar">{p.titular}</td>
                  <td className="m-ocultar">{p.metodo}{p.referencia && ` · ${p.referencia}`}</td>
                  <td className="m-ocultar">{p.usuario}</td>
                  <td className="r"><b>{fmt(p.valor)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Shell>
  );
}
