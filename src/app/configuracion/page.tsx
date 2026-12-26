import { q } from "@/lib/db";
import { getConfig } from "@/lib/data";
import { sesion } from "@/lib/session";
import { guardarConfig, crearUsuario, cambiarClave, activarUsuario, guardarMensajes, restaurarMensaje } from "../actions";
import { TIPOS, VARIABLES, variables } from "@/lib/mensajes";
import { EditorPlantilla } from "./plantillas";
import type { BonoEstado } from "@/lib/data";
import { Shell, Avisos } from "../ui";

export const dynamic = "force-dynamic";

export default async function Configuracion({ searchParams }: { searchParams: Promise<any> }) {
  const [s, cfg] = await Promise.all([sesion(), getConfig()]);
  const enMensajes = Boolean((await searchParams).m);
  const admin = s.rol === "admin";
  const usuarios = admin ? await q("SELECT id, usuario, nombre, rol, activo FROM usuarios ORDER BY id") : [];

  return (
    <Shell>
      <h1>{admin ? "Configuración" : "Mi cuenta"}</h1>
      <p className="sub">{admin ? "Datos de la parroquia, valores del bono y usuarios del sistema." : `Sesión de ${s.nombre}`}</p>
      {!enMensajes && <Avisos sp={searchParams} />}

      {admin && (
        <form className="card f" action={guardarConfig}>
          <h2>Parroquia y bono</h2>
          <div className="fila">
            <label>Nombre de la parroquia<input name="parroquia" defaultValue={cfg.parroquia} /></label>
            <label>Subtítulo<input name="subtitulo" defaultValue={cfg.subtitulo} /></label>
            <label>NIT<input name="nit" defaultValue={cfg.nit} /></label>
          </div>
          <div className="fila">
            <label>Dirección<input name="direccion" defaultValue={cfg.direccion} /></label>
            <label>Teléfono / WhatsApp<input name="telefono" defaultValue={cfg.telefono} /></label>
            <label>Cuenta bancaria<input name="cuenta" defaultValue={cfg.cuenta} /></label>
          </div>
          <div className="fila">
            <label>Nombre del bono<input name="nombre_bono" defaultValue={cfg.nombre_bono} /></label>
            <label>Año<input name="anio" type="number" defaultValue={cfg.anio} /></label>
            <label>Valor del bono<input name="valor_bono" type="number" defaultValue={cfg.valor_bono} /></label>
            <label>N.º de cuotas<input name="num_cuotas" type="number" min={1} defaultValue={cfg.num_cuotas} /></label>
          </div>
          <div className="fila">
            <label>Primer número del talonario<input name="numero_min" type="number" defaultValue={cfg.numero_min} /></label>
            <label>Último número del talonario<input name="numero_max" type="number" defaultValue={cfg.numero_max} /></label>
          </div>
          <div><button className="btn">Guardar configuración</button></div>
        </form>
      )}

      {admin && (() => {
        const ejemploBono = { id: 0, numero: 158, titular: "María Pérez Gómez", cedula: "", telefono: "3001234567", direccion: "", email: "", vendedor: "",
          fecha_venta: "", anulado: false, extraviado: false, extraviado_fecha: null, notas: "", pagado: 45000, ultimo_pago: null,
          cuotas: 3, saldo: cfg.valor_bono - 45000, estado: "Atrasado", cuotas_debidas: 2, valor_debido: 30000 } as BonoEstado;
        const ej = variables(ejemploBono, cfg, { id: 0, fecha: "2027-02-26", tipo: "Mensual", premio: 500000, cuotas_requeridas: 5,
          numero_ganador: null, bono_ganador_id: null, ganador_habil: null, entregado: false, fecha_entrega: null, notas: "" }, { id: 42, valor: 15000, fecha: "2026-12-26" });
        return (
          <div id="mensajes">
            <form action={guardarMensajes} className="f" style={{ marginBottom: 12 }}>
              <div className="cabecera" style={{ marginBottom: 0 }}>
                <div>
                  <h1 style={{ fontSize: "1.25rem" }}>Mensajes de WhatsApp</h1>
                  <p className="sub" style={{ margin: 0 }}>Textos que se abren listos en WhatsApp. Los datos entre llaves, como {"{nombre}"} o {"{saldo}"}, se reemplazan solos con los de cada bono.</p>
                </div>
                <button className="btn">Guardar mensajes</button>
              </div>
              {enMensajes && <Avisos sp={searchParams} />}
              {TIPOS.map((t) => (
                <EditorPlantilla key={t.campo} nombre={t.campo} titulo={t.titulo} ayuda={t.ayuda} inicial={String(cfg[t.campo] ?? "")} ejemplo={ej} variables={VARIABLES} />
              ))}
              <div><button className="btn">Guardar mensajes</button></div>
            </form>
            <details className="card">
              <summary>Restaurar un texto sugerido</summary>
              <div className="acciones" style={{ marginTop: 10 }}>
                {TIPOS.map((t) => (
                  <form key={t.campo} action={restaurarMensaje}><input type="hidden" name="campo" value={t.campo} /><button className="btn sec chico">{t.titulo}</button></form>
                ))}
              </div>
            </details>
          </div>
        );
      })()}

      {admin && (
        <div className="card tabla">
          <h2>Usuarios</h2>
          <table>
            <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Estado</th><th>Nueva contraseña</th><th></th></tr></thead>
            <tbody>
              {usuarios.map((u: any) => (
                <tr key={u.id}>
                  <td>{u.nombre}</td><td>{u.usuario}</td>
                  <td>{u.rol === "admin" ? "Administrador" : "Operador"}</td>
                  <td>{u.activo ? <span className="badge b-ok">Activo</span> : <span className="badge b-gris">Inactivo</span>}</td>
                  <td>
                    <form action={cambiarClave} className="acciones">
                      <input type="hidden" name="id" value={u.id} />
                      <input name="clave" type="password" minLength={6} placeholder="Nueva" required style={{ width: 130 }} />
                      <button className="btn sec chico">Cambiar</button>
                    </form>
                  </td>
                  <td>{u.id !== s.id && <form action={activarUsuario}><input type="hidden" name="id" value={u.id} /><button className="btn sec chico">{u.activo ? "Desactivar" : "Activar"}</button></form>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={crearUsuario} className="fila" style={{ marginTop: 16 }}>
            <label>Nombre<input name="nombre" required /></label>
            <label>Usuario<input name="usuario" required /></label>
            <label>Contraseña<input name="clave" type="password" minLength={6} required /></label>
            <label>Rol<select name="rol"><option value="operador">Operador (registra bonos y pagos)</option><option value="admin">Administrador</option></select></label>
            <button className="btn">Crear usuario</button>
          </form>
        </div>
      )}

      {!admin && (
        <form className="card fila" action={cambiarClave}>
          <label>Nueva contraseña<input name="clave" type="password" minLength={6} required /></label>
          <button className="btn">Cambiar contraseña</button>
        </form>
      )}
    </Shell>
  );
}
