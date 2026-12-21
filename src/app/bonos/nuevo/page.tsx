import { q } from "@/lib/db";
import { getConfig, hoy, valorCuota } from "@/lib/data";
import { crearBono } from "../../actions";
import { Shell, Avisos } from "../../ui";

export const dynamic = "force-dynamic";

export default async function NuevoBono({ searchParams }: { searchParams: Promise<any> }) {
  const sp = await searchParams;
  const cfg = await getConfig();
  const usados = new Set((await q<{ numero: number }>("SELECT numero FROM bonos")).map((r) => r.numero));
  let sugerido = cfg.numero_min;
  while (usados.has(sugerido) && sugerido < cfg.numero_max) sugerido++;
  const vendedores = (await q<{ vendedor: string }>("SELECT DISTINCT vendedor FROM bonos WHERE vendedor<>'' ORDER BY 1")).map((r) => r.vendedor);

  return (
    <Shell>
      <h1>Registrar bono vendido</h1>
      <p className="sub">Escriba los datos del titular tal como aparecen en la cédula (se exigen para entregar premios).</p>
      <Avisos sp={searchParams} />
      <form className="card f" action={crearBono}>
        <div className="fila">
          <label>Número del bono<input name="numero" type="number" min={cfg.numero_min} max={cfg.numero_max} defaultValue={sp.numero ?? sugerido} required /></label>
          <label>Fecha de venta<input name="fecha_venta" type="date" defaultValue={hoy()} /></label>
          <label>Vendedor / responsable<input name="vendedor" list="vendedores" /></label>
          <datalist id="vendedores">{vendedores.map((v) => <option key={v} value={v} />)}</datalist>
        </div>
        <div className="fila">
          <label>Nombre completo del titular<input name="titular" required /></label>
          <label>Cédula<input name="cedula" inputMode="numeric" /></label>
          <label>Teléfono / WhatsApp<input name="telefono" inputMode="tel" /></label>
        </div>
        <div className="fila">
          <label>Dirección<input name="direccion" /></label>
          <label>Correo (opcional)<input name="email" type="email" /></label>
        </div>
        <label>Notas<textarea name="notas" rows={2} /></label>
        <div className="card" style={{ background: "var(--oro-claro)", border: 0, margin: 0 }}>
          <div className="fila">
            <label>Pago inicial (opcional)
              <select name="pago_inicial" defaultValue={valorCuota(cfg)}>
                <option value="0">Sin pago por ahora</option>
                {Array.from({ length: cfg.num_cuotas }, (_, i) => i + 1).map((k) => (
                  <option key={k} value={k === cfg.num_cuotas ? cfg.valor_bono : k * valorCuota(cfg)}>
                    {k === cfg.num_cuotas ? `De contado — $${cfg.valor_bono.toLocaleString("es-CO")}` : `${k} cuota${k > 1 ? "s" : ""} — $${(k * valorCuota(cfg)).toLocaleString("es-CO")}`}
                  </option>
                ))}
              </select>
            </label>
            <label>Medio de pago
              <select name="metodo"><option>Efectivo</option><option>Transferencia</option><option>Nequi</option><option>Daviplata</option><option>Consignación</option></select>
            </label>
          </div>
        </div>
        <div><button className="btn oro">Guardar bono</button></div>
      </form>
    </Shell>
  );
}
