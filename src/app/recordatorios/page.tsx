import Link from "next/link";
import { q } from "@/lib/db";
import { fmt, fecha, num, hoy } from "@/lib/data";
import { sesion } from "@/lib/session";
import { pendientesProximoSorteo, waConfigurado, wa, normalizarTelefono, diasDesde } from "@/lib/whatsapp";
import { guardarConfigWhatsapp, enviarRecordatoriosSeleccionados } from "../actions";
import { Shell, Avisos } from "../ui";
import { MarcarTodos, BotonEnviar } from "./cliente";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const COLORES: Record<string, string> = { enviado: "b-gris", entregado: "b-ok", "leído": "b-Pagado", fallido: "b-no", recibido: "b-oro" };

export default async function Recordatorios({ searchParams }: { searchParams: Promise<any> }) {
  const s = await sesion();
  const admin = s.rol === "admin";
  const { cfg, sorteo, lista } = await pendientesProximoSorteo();
  const listo = waConfigurado();
  const dias = sorteo ? Math.round((Date.parse(sorteo.fecha) - Date.parse(hoy())) / 864e5) : 0;
  const historial = await q(
    `SELECT m.*, b.numero, b.titular FROM mensajes m LEFT JOIN bonos b ON b.id=m.bono_id ORDER BY m.id DESC LIMIT 100`
  );
  const stats = await q<{ estado: string; n: number }>(
    `SELECT estado, count(*)::int n FROM mensajes WHERE tipo<>'entrante' AND creado > now() - interval '30 days' GROUP BY 1`
  );

  return (
    <Shell>
      <h1>Recordatorios por WhatsApp</h1>
      <p className="sub">Mensajes oficiales con la API de WhatsApp de Meta: recordatorio de cuotas antes de cada sorteo y confirmación de pagos.</p>
      <Avisos sp={searchParams} />

      {!listo && (
        <div className="alerta error">
          WhatsApp aún no está conectado. Falta poner <b>WHATSAPP_TOKEN</b> y <b>WHATSAPP_PHONE_NUMBER_ID</b> en las variables de entorno de Vercel. Los pasos están en el README, sección “WhatsApp”.
        </div>
      )}

      <div className="grid g4" style={{ marginBottom: 18 }}>
        <div className="kpi"><span>Conexión</span><b>{listo ? "Conectado" : "Sin configurar"}</b><small>API {wa.version} · idioma “{wa.idioma}”</small></div>
        <div className="kpi"><span>Próximo sorteo</span><b>{sorteo ? fecha(sorteo.fecha) : "—"}</b><small>{sorteo ? `en ${dias} días · ${sorteo.tipo}` : ""}</small></div>
        <div className="kpi"><span>No jugarían hoy</span><b>{lista.length}</b><small>{lista.filter((b) => !normalizarTelefono(b.telefono)).length} sin celular válido</small></div>
        <div className="kpi"><span>Últimos 30 días</span><b>{stats.reduce((a, x) => a + x.n, 0)}</b>
          <small>{stats.map((x) => `${x.n} ${x.estado}`).join(" · ") || "Sin envíos"}</small></div>
      </div>

      {admin && (
        <form className="card f" action={guardarConfigWhatsapp}>
          <h2>Envío automático</h2>
          <div className="fila">
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--texto)" }}>
              <input type="checkbox" name="wa_auto" defaultChecked={cfg.wa_auto} style={{ width: "auto" }} /> Enviar recordatorios automáticos (9:00 a. m.)
            </label>
            <label>Empezar cuando falten (días)<input type="number" name="wa_dias_antes" min={0} defaultValue={cfg.wa_dias_antes} /></label>
            <label>No repetir a la misma persona antes de (días)<input type="number" name="wa_min_dias" min={1} defaultValue={cfg.wa_min_dias} /></label>
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--texto)" }}>
            <input type="checkbox" name="wa_confirmar_pago" defaultChecked={cfg.wa_confirmar_pago} style={{ width: "auto" }} /> Enviar confirmación por WhatsApp cada vez que se registra un pago
          </label>
          <div><button className="btn">Guardar</button></div>
        </form>
      )}

      <form className="card tabla" action={enviarRecordatoriosSeleccionados}>
        <div className="cabecera" style={{ marginBottom: 10 }}>
          <div>
            <h2 style={{ margin: 0 }}>Quienes hoy no jugarían el próximo sorteo</h2>
            {sorteo && <p className="sub" style={{ margin: 0 }}>El sorteo del {fecha(sorteo.fecha)} exige {sorteo.cuotas_requeridas >= cfg.num_cuotas ? "el bono pagado totalmente" : `${sorteo.cuotas_requeridas} cuota(s)`}.</p>}
          </div>
          {admin && lista.length > 0 && <BotonEnviar deshabilitado={!listo} />}
        </div>
        {lista.length === 0 ? <p className="vacio">Todos los bonos juegan el próximo sorteo. 🙌</p> : (
          <table>
            <thead><tr>{admin && <th><MarcarTodos /></th>}<th>N.º</th><th>Titular</th><th>Celular</th><th className="c">Le faltan</th><th className="r">Valor</th><th>Último recordatorio</th></tr></thead>
            <tbody>
              {lista.map((b) => {
                const tel = normalizarTelefono(b.telefono);
                const reciente = diasDesde(b.ultimo_recordatorio) < cfg.wa_min_dias;
                return (
                  <tr key={b.id}>
                    {admin && <td><input type="checkbox" name="bono" value={b.id} defaultChecked={!!tel && !reciente} disabled={!tel} style={{ width: "auto" }} /></td>}
                    <td><Link className="mono" href={`/bonos/${b.numero}`}>{num(b.numero)}</Link></td>
                    <td>{b.titular}</td>
                    <td>{tel ? `+${tel}` : <span className="badge b-no">{b.telefono ? "Inválido" : "Sin celular"}</span>}</td>
                    <td className="c">{b.falta.cuotas} cuota{b.falta.cuotas === 1 ? "" : "s"}</td>
                    <td className="r"><b>{fmt(b.falta.valor)}</b></td>
                    <td>{b.ultimo_recordatorio ? new Date(b.ultimo_recordatorio).toLocaleDateString("es-CO", { timeZone: "America/Bogota" }) : "Nunca"}{reciente && <> <span className="badge b-gris">reciente</span></>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </form>

      <div className="card tabla">
        <h2>Historial de mensajes</h2>
        {historial.length === 0 ? <p className="vacio">Todavía no se han enviado mensajes.</p> : (
          <table>
            <thead><tr><th>Fecha</th><th>Bono</th><th>Tipo</th><th>Mensaje</th><th>Estado</th></tr></thead>
            <tbody>
              {historial.map((m: any) => (
                <tr key={m.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{new Date(m.creado).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "short", timeStyle: "short" })}</td>
                  <td>{m.numero != null ? <Link className="mono" href={`/bonos/${m.numero}`}>{num(m.numero)}</Link> : "—"}<br /><small>{m.titular || `+${m.telefono}`}</small></td>
                  <td>{m.tipo === "entrante" ? "Respuesta" : m.tipo === "pago" ? "Confirmación de pago" : "Recordatorio"}<br /><small style={{ color: "var(--suave)" }}>{m.usuario}</small></td>
                  <td style={{ maxWidth: 360 }}>{m.texto}{m.error && <><br /><small style={{ color: "var(--rojo)" }}>{m.error}</small></>}</td>
                  <td><span className={`badge ${COLORES[m.estado] || "b-gris"}`}>{m.estado}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Shell>
  );
}
