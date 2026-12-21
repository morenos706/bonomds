import { q, q1 } from "./db";
import { fmt, fecha, num, valorCuota, getConfig, getSorteos, getBonos, hoy, habilesEnSorteo, type Config, type Sorteo, type BonoEstado } from "./data";

/** Variables de entorno de la WhatsApp Cloud API (Meta). */
export const wa = {
  token: process.env.WHATSAPP_TOKEN || "",
  phoneId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
  version: process.env.WHATSAPP_API_VERSION || "v26.0",
  base: process.env.WHATSAPP_API_BASE || "https://graph.facebook.com",
  idioma: process.env.WHATSAPP_TEMPLATE_LANG || "es",
  plantillaRecordatorio: process.env.WHATSAPP_TEMPLATE_RECORDATORIO || "recordatorio_bono",
  plantillaPago: process.env.WHATSAPP_TEMPLATE_PAGO || "pago_bono",
};
export const waConfigurado = () => Boolean(wa.token && wa.phoneId);

/** Convierte un celular colombiano a formato internacional: 3001234567 -> 573001234567 */
export function normalizarTelefono(t: string): string | null {
  const d = (t || "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("3")) return "57" + d;
  if (d.length === 12 && d.startsWith("573")) return d;
  if (d.length >= 11 && d.length <= 15 && !d.startsWith("0")) return d; // otro país ya con indicativo
  return null;
}

type Envio = { ok: boolean; wamid?: string; error?: string };

async function enviarPlantilla(telefono: string, plantilla: string, params: string[]): Promise<Envio> {
  if (!waConfigurado()) return { ok: false, error: "WhatsApp no está configurado (faltan WHATSAPP_TOKEN y WHATSAPP_PHONE_NUMBER_ID)." };
  try {
    const r = await fetch(`${wa.base}/${wa.version}/${wa.phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${wa.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: telefono,
        type: "template",
        template: {
          name: plantilla,
          language: { code: wa.idioma },
          components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
        },
      }),
    });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = j?.error;
      return { ok: false, error: e ? `${e.message}${e.code ? ` (código ${e.code})` : ""}${e.error_data?.details ? ` — ${e.error_data.details}` : ""}` : `HTTP ${r.status}` };
    }
    return { ok: true, wamid: j?.messages?.[0]?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message || "Error de red" };
  }
}

async function enviarYRegistrar(bonoId: number, tipo: string, telefonoCrudo: string, plantilla: string, params: string[], texto: string, usuario: string) {
  const tel = normalizarTelefono(telefonoCrudo);
  if (!tel) {
    await q("INSERT INTO mensajes (bono_id, tipo, telefono, texto, estado, error, usuario) VALUES ($1,$2,$3,$4,'fallido',$5,$6)",
      [bonoId, tipo, telefonoCrudo || "(vacío)", texto, "Teléfono inválido o vacío", usuario]);
    return { ok: false, error: "Teléfono inválido o vacío" };
  }
  const r = await enviarPlantilla(tel, plantilla, params);
  await q("INSERT INTO mensajes (bono_id, tipo, telefono, texto, estado, wamid, error, usuario) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
    [bonoId, tipo, tel, texto, r.ok ? "enviado" : "fallido", r.wamid ?? null, r.error ?? "", usuario]);
  return r;
}

/** Calcula qué le falta a un bono para jugar un sorteo. */
export function faltante(b: BonoEstado, s: Sorteo, cfg: Config) {
  const vc = valorCuota(cfg);
  const total = s.cuotas_requeridas >= cfg.num_cuotas;
  const cuotas = total ? cfg.num_cuotas - b.cuotas : Math.max(0, s.cuotas_requeridas - b.cuotas);
  const valor = total ? b.saldo : Math.max(0, Math.min(b.saldo, s.cuotas_requeridas * vc - b.pagado));
  return { cuotas, valor };
}

/**
 * Plantilla "recordatorio_bono" (5 variables):
 * {{1}} nombre · {{2}} número de bono · {{3}} cuotas pendientes · {{4}} valor pendiente · {{5}} fecha del sorteo
 */
export async function enviarRecordatorio(b: BonoEstado, s: Sorteo, cfg: Config, usuario: string) {
  const f = faltante(b, s, cfg);
  const params = [b.titular.split(" ")[0] || b.titular, num(b.numero), String(f.cuotas), fmt(f.valor), fecha(s.fecha)];
  const texto = `Recordatorio: ${f.cuotas} cuota(s) · ${fmt(f.valor)} para el sorteo del ${fecha(s.fecha)}`;
  return enviarYRegistrar(b.id, "recordatorio", b.telefono, wa.plantillaRecordatorio, params, texto, usuario);
}

/**
 * Plantilla "pago_bono" (4 variables):
 * {{1}} nombre · {{2}} valor recibido · {{3}} número de bono · {{4}} saldo pendiente
 */
export async function enviarConfirmacionPago(bonoId: number, valor: number, usuario: string) {
  const cfg = await getConfig();
  if (!cfg.wa_confirmar_pago || !waConfigurado()) return;
  const b = await q1("SELECT b.*, COALESCE(SUM(p.valor) FILTER (WHERE NOT p.anulado),0)::int AS pagado FROM bonos b LEFT JOIN pagos p ON p.bono_id=b.id WHERE b.id=$1 GROUP BY b.id", [bonoId]);
  if (!b || !b.telefono) return;
  const saldo = Math.max(0, cfg.valor_bono - b.pagado);
  const params = [b.titular.split(" ")[0] || b.titular, fmt(valor), num(b.numero), fmt(saldo)];
  await enviarYRegistrar(b.id, "pago", b.telefono, wa.plantillaPago, params, `Confirmación de pago ${fmt(valor)} · saldo ${fmt(saldo)}`, usuario);
}

/** Bonos que hoy NO jugarían el próximo sorteo, con la fecha de su último recordatorio. */
export async function pendientesProximoSorteo() {
  const [cfg, sorteos, bonos] = await Promise.all([getConfig(), getSorteos(), getBonos()]);
  const h = hoy();
  const sorteo = sorteos.find((s) => s.fecha >= h) || null;
  if (!sorteo) return { cfg, sorteo, lista: [] as (BonoEstado & { ultimo_recordatorio: string | null; ultimo_intento: string | null; falta: { cuotas: number; valor: number } })[] };
  const habiles = await habilesEnSorteo(sorteo, cfg);
  const filas = await q<{ bono_id: number; f: string | null; i: string }>(
    `SELECT bono_id, MAX(creado) FILTER (WHERE estado<>'fallido')::text AS f, MAX(creado)::text AS i
       FROM mensajes WHERE tipo='recordatorio' GROUP BY bono_id`
  );
  const ult = new Map(filas.map((r) => [r.bono_id, r.f]));
  const intento = new Map(filas.map((r) => [r.bono_id, r.i]));
  const lista = bonos
    .filter((b) => !b.anulado && !habiles.has(b.id))
    .map((b) => ({ ...b, ultimo_recordatorio: ult.get(b.id) ?? null, ultimo_intento: intento.get(b.id) ?? null, falta: faltante(b, sorteo, cfg) }));
  return { cfg, sorteo, lista };
}

/** Envía en lotes pequeños para no saturar la API. */
export async function enviarLote<T>(items: T[], fn: (x: T) => Promise<{ ok: boolean }>, lote = 5) {
  let ok = 0, fallo = 0;
  for (let i = 0; i < items.length; i += lote) {
    const rs = await Promise.all(items.slice(i, i + lote).map(fn));
    rs.forEach((r) => (r.ok ? ok++ : fallo++));
  }
  return { ok, fallo };
}

export const diasDesde = (ts: string | null) => (ts ? (Date.now() - Date.parse(ts)) / 864e5 : Infinity);
