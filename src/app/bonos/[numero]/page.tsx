import Link from "next/link";
import { notFound } from "next/navigation";
import { q } from "@/lib/db";
import { getBonos, getConfig, getSorteos, habilParaSorteo, fmt, fecha, num, hoy, valorCuota } from "@/lib/data";
import { sesion } from "@/lib/session";
import { editarBono, registrarPago, anularPago, marcarExtraviado, anularBono, eliminarBono } from "../../actions";
import { Shell, Avisos, Estado, BotonWa } from "../../ui";
import { mensaje } from "@/lib/mensajes";

export const dynamic = "force-dynamic";

export default async function Bono({ params, searchParams }: { params: Promise<{ numero: string }>; searchParams: Promise<any> }) {
  const numero = Number((await params).numero);
  const [s, cfg, sorteos, [b]] = await Promise.all([sesion(), getConfig(), getSorteos(), getBonos("WHERE b.numero=$1", [numero])]);
  if (!b) notFound();
  const admin = s.rol === "admin";
  const pagos = await q("SELECT * FROM pagos WHERE bono_id=$1 ORDER BY fecha, id", [b.id]);
  const h = hoy();
  const elegibilidad = await Promise.all(sorteos.map(async (so) => ({ so, ...(await habilParaSorteo(b.id, so, cfg)) })));
  const vc = valorCuota(cfg);
  const yo = `/bonos/${numero}`;
  const sp = await searchParams;
  const proximo = sorteos.find((x) => x.fecha >= h) ?? null;
  const msg = (tipo: "registro" | "recordatorio" | "atrasado") => mensaje(tipo, b, cfg, proximo);
  const msgPago = (p: any) => mensaje("pago", b, cfg, proximo, p);
  const reciboNuevo = sp.recibo ? pagos.find((p: any) => p.id === Number(sp.recibo)) : null;

  return (
    <Shell>
      <div className="cabecera">
        <div>
          <h1>Bono N.º {num(b.numero)} <Estado e={b.estado} /> {b.extraviado && <span className="badge b-oro">Reportado extraviado {fecha(b.extraviado_fecha)}</span>}</h1>
          <p className="sub">{b.titular}{b.cedula && ` · C.C. ${b.cedula}`}{b.telefono && ` · ${b.telefono}`}</p>
        </div>
        <div className="acciones">
          <Link className="btn sec" href="/bonos">← Volver</Link>
        </div>
      </div>
      <Avisos sp={searchParams} />
      {(sp.nuevo || reciboNuevo) && (
        <div className="card acciones" style={{ background: "#eef8e8", borderColor: "#cfe9bf" }}>
          <b style={{ color: "var(--verde)" }}>{reciboNuevo ? `¿Enviar el agradecimiento del pago de ${fmt(reciboNuevo.valor)}?` : "¿Avisarle al titular que su bono quedó registrado?"}</b>
          {reciboNuevo ? <BotonWa oro url={msgPago(reciboNuevo).url} texto="Enviar gracias por WhatsApp" /> : <BotonWa oro url={msg("registro").url} texto="Enviar mensaje de registro" />}
          {reciboNuevo && <Link className="btn sec" href={`/recibo/${reciboNuevo.id}`}>Ver recibo</Link>}
        </div>
      )}

      {!b.anulado && (
        <div className="card">
          <h2>Mensajes por WhatsApp</h2>
          <div className="acciones">
            <BotonWa url={msg("registro").url} texto="Bono registrado" />
            {b.saldo > 0 && <BotonWa url={msg("recordatorio").url} texto="Recordatorio de pago" />}
            {b.estado === "Atrasado" && <BotonWa oro url={msg("atrasado").url} texto="Bono atrasado" />}
            {pagos.filter((p: any) => !p.anulado).slice(-1).map((p: any) => <BotonWa key={p.id} url={msgPago(p).url} texto={`Gracias por pago de ${fmt(p.valor)}`} />)}
          </div>
          {!b.telefono && <p style={{ color: "var(--rojo)", fontSize: ".85rem", margin: "8px 0 0" }}>Agregue el celular del titular (en “Editar datos”) para poder enviar mensajes.</p>}
          <p style={{ color: "var(--suave)", fontSize: ".8rem", margin: "8px 0 0" }}>Se abre WhatsApp con el mensaje escrito; usted revisa y pulsa enviar. Los textos se cambian en Configuración.</p>
        </div>
      )}

      <div className="grid g3" style={{ marginBottom: 18 }}>
        <div className="kpi"><span>Pagado</span><b>{fmt(b.pagado)}</b>
          <div className="progreso" style={{ marginTop: 6 }}><i style={{ width: `${Math.min(100, (b.pagado / cfg.valor_bono) * 100)}%` }} /></div></div>
        <div className="kpi"><span>Cuotas</span><b>{b.cuotas} de {cfg.num_cuotas}</b><small>Cuota de {fmt(vc)}</small></div>
        <div className="kpi"><span>Saldo</span><b>{fmt(b.saldo)}</b><small>{b.valor_debido > 0 ? `Debe ${fmt(b.valor_debido)} para estar al día` : "Sin deuda vencida"}</small></div>
      </div>

      {!b.anulado && b.saldo > 0 && (
        <div className="card" style={{ borderLeft: "4px solid var(--oro)" }}>
          <h2>Registrar pago</h2>
          <form className="fila" action={registrarPago}>
            <input type="hidden" name="numero" value={b.numero} />
            <input type="hidden" name="volver" value={yo} />
            <label>Valor
              <select name="valor" defaultValue={Math.min(vc, b.saldo)}>
                {Array.from({ length: Math.ceil(b.saldo / vc) }, (_, i) => Math.min((i + 1) * vc, b.saldo)).map((v, i) => (
                  <option key={i} value={v}>{fmt(v)}{v === b.saldo ? " (saldo total)" : ` (${i + 1} cuota${i ? "s" : ""})`}</option>
                ))}
              </select>
            </label>
            <label>Fecha<input name="fecha" type="date" defaultValue={h} /></label>
            <label>Medio<select name="metodo"><option>Efectivo</option><option>Transferencia</option><option>Nequi</option><option>Daviplata</option><option>Consignación</option></select></label>
            <label>Referencia<input name="referencia" placeholder="N.º transacción" /></label>
            <button className="btn oro">Registrar</button>
          </form>
        </div>
      )}

      <div className="grid g2">
        <div className="card tabla">
          <h2>Historial de pagos</h2>
          {pagos.length === 0 ? <p className="vacio">Sin pagos.</p> : (
            <table>
              <thead><tr><th>Recibo</th><th>Fecha</th><th>Medio</th><th className="r">Valor</th><th></th></tr></thead>
              <tbody>
                {pagos.map((p: any) => (
                  <tr key={p.id} style={p.anulado ? { opacity: .5 } : {}}>
                    <td><Link href={`/recibo/${p.id}`}>#{p.id}</Link>{!p.anulado && msgPago(p).url && <> · <a href={msgPago(p).url!} target="_blank" rel="noopener noreferrer" title="Enviar gracias por WhatsApp">WA</a></>}</td>
                    <td>{fecha(p.fecha)}<br /><small style={{ color: "var(--suave)" }}>{p.usuario}</small></td>
                    <td>{p.metodo}{p.referencia && <><br /><small>{p.referencia}</small></>}</td>
                    <td className="r" style={p.anulado ? { textDecoration: "line-through" } : {}}>{fmt(p.valor)}</td>
                    <td className="r">
                      {p.anulado ? <span className="badge b-gris">Anulado</span> : admin && (
                        <form action={anularPago}><input type="hidden" name="id" value={p.id} /><button className="btn peligro chico">Anular</button></form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card tabla">
          <h2>¿Juega en cada sorteo?</h2>
          <table>
            <thead><tr><th>Sorteo</th><th className="c">Exige</th><th>Resultado</th></tr></thead>
            <tbody>
              {elegibilidad.map(({ so, habil, cuotas }) => (
                <tr key={so.id}>
                  <td>{fecha(so.fecha)}<br /><small style={{ color: "var(--suave)" }}>{so.tipo} · {fmt(so.premio)}</small></td>
                  <td className="c">{so.cuotas_requeridas >= cfg.num_cuotas ? "Total" : `${so.cuotas_requeridas} cuota${so.cuotas_requeridas === 1 ? "" : "s"}`}</td>
                  <td>
                    {habil ? <span className="badge b-ok">Juega</span>
                      : so.fecha < h ? <span className="badge b-no">No jugó ({cuotas} cuotas)</span>
                      : <span className="badge b-gris">Faltan {Math.max(0, so.cuotas_requeridas - cuotas)} cuota(s)</span>}
                    {so.bono_ganador_id === b.id && <> <span className="badge b-oro">🏆 Número ganador</span></>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <details className="card">
        <summary>Editar datos del titular</summary>
        <form className="f" action={editarBono} style={{ marginTop: 14 }}>
          <input type="hidden" name="numero" value={b.numero} />
          <div className="fila">
            <label>Nombre completo<input name="titular" defaultValue={b.titular} required /></label>
            <label>Cédula<input name="cedula" defaultValue={b.cedula} /></label>
            <label>Teléfono<input name="telefono" defaultValue={b.telefono} /></label>
          </div>
          <div className="fila">
            <label>Dirección<input name="direccion" defaultValue={b.direccion} /></label>
            <label>Correo<input name="email" defaultValue={b.email} /></label>
            <label>Vendedor<input name="vendedor" defaultValue={b.vendedor} /></label>
            <label>Fecha de venta<input name="fecha_venta" type="date" defaultValue={b.fecha_venta} /></label>
          </div>
          <label>Notas<textarea name="notas" rows={2} defaultValue={b.notas} /></label>
          <div><button className="btn">Guardar cambios</button></div>
        </form>
      </details>

      <details className="card">
        <summary>Extravío, anulación y otras acciones</summary>
        <div className="acciones" style={{ marginTop: 14 }}>
          <form action={marcarExtraviado} className="acciones">
            <input type="hidden" name="numero" value={b.numero} />
            <input type="hidden" name="valor" value={b.extraviado ? "0" : "1"} />
            {!b.extraviado && <input type="date" name="fecha" defaultValue={h} style={{ width: "auto" }} />}
            <button className="btn sec">{b.extraviado ? "Quitar reporte de extravío" : "Reportar bono extraviado"}</button>
          </form>
          {admin && (
            <form action={anularBono}>
              <input type="hidden" name="numero" value={b.numero} />
              <input type="hidden" name="valor" value={b.anulado ? "0" : "1"} />
              <button className="btn peligro">{b.anulado ? "Reactivar bono" : "Anular bono"}</button>
            </form>
          )}
          {admin && pagos.length === 0 && (
            <form action={eliminarBono}>
              <input type="hidden" name="numero" value={b.numero} />
              <button className="btn peligro">Eliminar registro (liberar número)</button>
            </form>
          )}
        </div>
        <p style={{ color: "var(--suave)", fontSize: ".85rem" }}>
          Según las condiciones, el extravío debe informarse antes del sorteo con carta autenticada en notaría dirigida al párroco.
        </p>
      </details>
    </Shell>
  );
}
