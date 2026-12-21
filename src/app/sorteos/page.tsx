import Link from "next/link";
import { q } from "@/lib/db";
import { getConfig, getSorteos, getBonos, habilesEnSorteo, fmt, fecha, num, hoy } from "@/lib/data";
import { sesion } from "@/lib/session";
import { guardarSorteo, eliminarSorteo, registrarResultado, marcarEntregado } from "../actions";
import { Shell, Avisos } from "../ui";

export const dynamic = "force-dynamic";

export default async function Sorteos({ searchParams }: { searchParams: Promise<any> }) {
  const [s, cfg, sorteos, bonos] = await Promise.all([sesion(), getConfig(), getSorteos(), getBonos()]);
  const admin = s.rol === "admin";
  const h = hoy();
  const proximo = sorteos.find((x) => x.fecha >= h);
  const ganadores = new Map(
    (await q("SELECT id, numero, titular, cedula, telefono FROM bonos WHERE id = ANY($1)", [sorteos.map((x) => x.bono_ganador_id).filter(Boolean)])).map((b: any) => [b.id, b])
  );
  // Cuántos bonos juegan el próximo sorteo (con pagos hasta hoy)
  let juegan = 0;
  if (proximo) {
    juegan = (await habilesEnSorteo(proximo, cfg)).size;
  }
  const totalPremios = sorteos.reduce((a, x) => a + x.premio, 0);

  return (
    <Shell>
      <h1>Sorteos</h1>
      <p className="sub">Se juegan con las tres últimas cifras del premio mayor de la Lotería de Medellín. Total en premios: {fmt(totalPremios)}.</p>
      <Avisos sp={searchParams} />

      {proximo && (
        <div className="grid g3" style={{ marginBottom: 18 }}>
          <div className="kpi"><span>Próximo sorteo</span><b>{fecha(proximo.fecha)}</b><small>{proximo.tipo} · {fmt(proximo.premio)}</small></div>
          <div className="kpi"><span>Bonos que juegan hoy</span><b>{juegan}</b><small>Exige {proximo.cuotas_requeridas >= cfg.num_cuotas ? "bono pagado totalmente" : `${proximo.cuotas_requeridas} cuota(s) pagadas`}</small></div>
          <div className="kpi"><span>No jugarían si fuera hoy</span><b>{bonos.filter((b) => !b.anulado).length - juegan}</b><small><Link href="/informes#morosos">Ver lista para llamar →</Link></small></div>
        </div>
      )}

      <div className="card tabla">
        <table>
          <thead><tr><th>Fecha</th><th>Tipo</th><th className="r">Premio</th><th className="c">Requisito</th><th>Número / ganador</th><th>Entrega</th>{admin && <th></th>}</tr></thead>
          <tbody>
            {sorteos.map((so) => {
              const g: any = so.bono_ganador_id ? ganadores.get(so.bono_ganador_id) : null;
              return (
                <tr key={so.id} style={so.id === proximo?.id ? { background: "var(--oro-claro)" } : {}}>
                  <td><b>{fecha(so.fecha)}</b>{so.notas && <><br /><small style={{ color: "var(--suave)" }}>{so.notas}</small></>}</td>
                  <td><span className={`badge ${so.tipo === "Mayor" ? "b-Pagado" : so.tipo === "Especial" ? "b-oro" : "b-gris"}`}>{so.tipo}</span></td>
                  <td className="r"><b>{fmt(so.premio)}</b></td>
                  <td className="c">{so.cuotas_requeridas >= cfg.num_cuotas ? "Pagado total" : `${so.cuotas_requeridas} cuota${so.cuotas_requeridas === 1 ? "" : "s"}`}</td>
                  <td>
                    {so.numero_ganador ? (
                      <>
                        <span className="mono" style={{ fontSize: "1.1rem" }}>{so.numero_ganador}</span>{" "}
                        {!g ? <span className="badge b-gris">No vendido · queda para la parroquia</span>
                          : so.ganador_habil ? <><span className="badge b-ok">Ganador</span><br /><Link href={`/bonos/${g.numero}`}>{g.titular}</Link> <small>{g.cedula && `C.C. ${g.cedula}`} {g.telefono}</small></>
                          : <><span className="badge b-no">No estaba al día · no juega</span><br /><small>{g.titular}</small></>}
                      </>
                    ) : admin && so.fecha <= h ? (
                      <form action={registrarResultado} className="acciones">
                        <input type="hidden" name="id" value={so.id} />
                        <input name="numero_ganador" placeholder="3 cifras" maxLength={6} inputMode="numeric" style={{ width: 90 }} required />
                        <button className="btn chico">Registrar</button>
                      </form>
                    ) : <span style={{ color: "var(--suave)" }}>Pendiente</span>}
                  </td>
                  <td>
                    {so.numero_ganador && g && so.ganador_habil ? (
                      so.entregado ? <><span className="badge b-ok">Entregado</span><br /><small>{fecha(so.fecha_entrega)}</small></>
                        : admin ? <form action={marcarEntregado}><input type="hidden" name="id" value={so.id} /><input type="hidden" name="valor" value="1" /><button className="btn oro chico">Marcar entregado</button></form>
                        : <span className="badge b-oro">Por entregar</span>
                    ) : "—"}
                  </td>
                  {admin && (
                    <td className="r">
                      <details>
                        <summary style={{ fontSize: ".85rem" }}>Editar</summary>
                        <form action={guardarSorteo} className="f" style={{ minWidth: 220, marginTop: 8, textAlign: "left" }}>
                          <input type="hidden" name="id" value={so.id} />
                          <label>Fecha<input type="date" name="fecha" defaultValue={so.fecha} /></label>
                          <label>Tipo<select name="tipo" defaultValue={so.tipo}><option>Mensual</option><option>Especial</option><option>Mayor</option></select></label>
                          <label>Premio<input type="number" name="premio" defaultValue={so.premio} /></label>
                          <label>Cuotas requeridas<input type="number" name="cuotas_requeridas" defaultValue={so.cuotas_requeridas} min={0} max={cfg.num_cuotas} /></label>
                          <label>Notas<input name="notas" defaultValue={so.notas} /></label>
                          <button className="btn chico">Guardar</button>
                        </form>
                        {so.numero_ganador && (
                          <form action={registrarResultado} style={{ marginTop: 6 }}>
                            <input type="hidden" name="id" value={so.id} /><input type="hidden" name="numero_ganador" value="" />
                            <button className="btn sec chico">Borrar resultado</button>
                          </form>
                        )}
                        <form action={eliminarSorteo} style={{ marginTop: 6 }}>
                          <input type="hidden" name="id" value={so.id} /><button className="btn peligro chico">Eliminar sorteo</button>
                        </form>
                      </details>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {admin && (
        <details className="card">
          <summary>+ Agregar sorteo</summary>
          <form action={guardarSorteo} className="fila" style={{ marginTop: 12 }}>
            <label>Fecha<input type="date" name="fecha" required /></label>
            <label>Tipo<select name="tipo"><option>Mensual</option><option>Especial</option><option>Mayor</option></select></label>
            <label>Premio<input type="number" name="premio" defaultValue={500000} required /></label>
            <label>Cuotas requeridas<input type="number" name="cuotas_requeridas" defaultValue={1} min={0} max={cfg.num_cuotas} /></label>
            <label>Notas<input name="notas" /></label>
            <button className="btn">Agregar</button>
          </form>
        </details>
      )}
      <p style={{ color: "var(--suave)", fontSize: ".85rem" }}>
        Para saber si un bono juega, el sistema solo cuenta los pagos con fecha igual o anterior a la del sorteo. Recuerde aplicar la retención en la fuente al entregar premios y exigir el bono físico y la cédula del titular.
      </p>
    </Shell>
  );
}
