import { q1 } from "@/lib/db";
import { getConfig } from "@/lib/data";
import { login, crearPrimerAdmin } from "../actions";
import { InstalarApp } from "../pwa";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  let primera = false, parroquia = "Parroquia Madre del Salvador", fallo = "";
  try {
    const r = await q1<{ n: number }>("SELECT count(*)::int AS n FROM usuarios");
    primera = r!.n === 0;
    parroquia = (await getConfig()).parroquia;
  } catch (e: any) {
    fallo = e.message;
  }
  return (
    <div className="login">
      <div className="card">
        <img src="/logo.png" alt="Logo parroquia" />
        <h1>{parroquia}</h1>
        <p className="sub">Control del Bono de la Solidaridad</p>
        {fallo && <div className="alerta error">No hay conexión con la base de datos: {fallo}</div>}
        {sp.error && <div className="alerta error">{sp.error}</div>}
        {primera ? (
          <form className="f" action={crearPrimerAdmin}>
            <div className="alerta ok">Primer ingreso: cree la cuenta del administrador.</div>
            <label>Nombre completo<input name="nombre" required /></label>
            <label>Usuario<input name="usuario" required autoComplete="username" /></label>
            <label>Contraseña (mín. 6)<input name="clave" type="password" required minLength={6} autoComplete="new-password" /></label>
            <button className="btn oro">Crear administrador</button>
          </form>
        ) : (
          <form className="f" action={login}>
            <label>Usuario<input name="usuario" required autoComplete="username" /></label>
            <label>Contraseña<input name="clave" type="password" required autoComplete="current-password" /></label>
            <button className="btn">Ingresar</button>
          </form>
        )}
        <div style={{ marginTop: 14 }}><InstalarApp /></div>
      </div>
    </div>
  );
}
