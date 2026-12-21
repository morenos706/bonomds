import { NextRequest } from "next/server";
import { q } from "@/lib/db";
import { hoy } from "@/lib/data";
import { enviarLote, enviarRecordatorio, pendientesProximoSorteo, waConfigurado, diasDesde } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Vercel Cron lo llama una vez al día (ver vercel.json).
 * Si faltan N días o menos para el próximo sorteo, recuerda a quienes hoy no jugarían,
 * sin repetir a quien ya se le escribió en los últimos días configurados.
 */
export async function GET(req: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) return new Response("No autorizado", { status: 401 });
  if (!waConfigurado()) return Response.json({ enviado: 0, motivo: "WhatsApp no configurado" });

  const { cfg, sorteo, lista } = await pendientesProximoSorteo();
  if (!cfg.wa_auto) return Response.json({ enviado: 0, motivo: "Envío automático desactivado" });
  if (!sorteo) return Response.json({ enviado: 0, motivo: "No hay próximo sorteo" });
  const dias = Math.round((Date.parse(sorteo.fecha) - Date.parse(hoy())) / 864e5);
  if (dias > cfg.wa_dias_antes) return Response.json({ enviado: 0, motivo: `Faltan ${dias} días para el sorteo` });

  const destinatarios = lista.filter((b) => b.telefono && diasDesde(b.ultimo_intento) >= cfg.wa_min_dias);
  const r = await enviarLote(destinatarios, (b) => enviarRecordatorio(b, sorteo, cfg, "Automático"));
  await q("INSERT INTO bitacora (usuario, accion) VALUES ('Automático', $1)", [`Recordatorios WhatsApp: ${r.ok} enviados, ${r.fallo} fallidos (sorteo ${sorteo.fecha})`]);
  return Response.json({ sorteo: sorteo.fecha, ...r });
}
