import { NextRequest } from "next/server";
import crypto from "crypto";
import { q, q1 } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Verificación del webhook (Meta llama con GET al configurarlo). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (sp.get("hub.mode") === "subscribe" && sp.get("hub.verify_token") && sp.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(sp.get("hub.challenge") || "", { status: 200 });
  }
  return new Response("Token de verificación inválido", { status: 403 });
}

/** Estados de entrega (enviado, entregado, leído, fallido) y respuestas de los feligreses. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secreto = process.env.WHATSAPP_APP_SECRET;
  if (secreto) {
    const firma = req.headers.get("x-hub-signature-256") || "";
    const esperada = "sha256=" + crypto.createHmac("sha256", secreto).update(raw).digest("hex");
    if (firma.length !== esperada.length || !crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) {
      return new Response("Firma inválida", { status: 401 });
    }
  }
  let body: any;
  try { body = JSON.parse(raw); } catch { return new Response("JSON inválido", { status: 400 }); }

  for (const entry of body?.entry ?? []) {
    for (const ch of entry?.changes ?? []) {
      const v = ch?.value ?? {};
      for (const st of v.statuses ?? []) {
        const estado = ({ sent: "enviado", delivered: "entregado", read: "leído", failed: "fallido" } as Record<string, string>)[st.status] || st.status;
        const error = (st.errors ?? []).map((e: any) => `${e.title || e.message || ""}${e.code ? ` (código ${e.code})` : ""}${e.error_data?.details ? ` — ${e.error_data.details}` : ""}`).join("; ");
        // No retroceder: "leído" no debe volver a "entregado" si los avisos llegan desordenados
        await q(
          `UPDATE mensajes SET estado=$2, error=CASE WHEN $3<>'' THEN $3 ELSE error END, actualizado=now()
            WHERE wamid=$1 AND NOT (estado='leído' AND $2 IN ('enviado','entregado')) AND NOT (estado='entregado' AND $2='enviado')`,
          [st.id, estado, error]
        );
      }
      for (const m of v.messages ?? []) {
        const tel = String(m.from || "");
        const texto = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? `[${m.type}]`;
        const b = await q1(
          "SELECT id FROM bonos WHERE regexp_replace(telefono,'\\D','','g') = right($1, 10) OR regexp_replace(telefono,'\\D','','g') = $1 LIMIT 1",
          [tel]
        );
        await q("INSERT INTO mensajes (bono_id, tipo, telefono, texto, estado, wamid) VALUES ($1,'entrante',$2,$3,'recibido',$4)", [b?.id ?? null, tel, texto, m.id]);
      }
    }
  }
  return new Response("OK", { status: 200 });
}
