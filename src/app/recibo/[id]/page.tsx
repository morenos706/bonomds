import Link from "next/link";
import { notFound } from "next/navigation";
import { q1 } from "@/lib/db";
import { getBonos, getConfig, getSorteos, fmt, fecha, num, hoy } from "@/lib/data";
import { mensaje } from "@/lib/mensajes";
import { BotonWa } from "../../ui";
import { sesion } from "@/lib/session";
import { Imprimir } from "../../nav";

export const dynamic = "force-dynamic";

export default async function Recibo({ params }: { params: Promise<{ id: string }> }) {
  await sesion();
  const id = Number((await params).id);
  const p = await q1("SELECT * FROM pagos WHERE id=$1", [id]);
  if (!p) notFound();
  const [cfg, [b], sorteos] = await Promise.all([getConfig(), getBonos("WHERE b.id=$1", [p.bono_id]), getSorteos()]);
  const wa = mensaje("pago", b, cfg, sorteos.find((x) => x.fecha >= hoy()) ?? null, p).url;
  return (
    <div style={{ padding: 14 }}>
      <div className="recibo">
        <div className="tope">
          <img src="/logo.png" alt="" />
          <div>
            <b style={{ color: "var(--azul)", fontSize: "1.1rem" }}>{cfg.parroquia}</b><br />
            <small>{cfg.subtitulo}{cfg.nit && ` · NIT ${cfg.nit}`}</small><br />
            <small>{cfg.direccion}{cfg.telefono && ` · Tel. ${cfg.telefono}`}</small>
          </div>
        </div>
        <h2 style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Recibo de donación</span><span>N.º {String(p.id).padStart(5, "0")}</span>
        </h2>
        {p.anulado && <div className="alerta error">RECIBO ANULADO</div>}
        <dl>
          <dt>Fecha</dt><dd>{fecha(p.fecha)}</dd>
          <dt>Recibimos de</dt><dd>{b.titular}{b.cedula && ` · C.C. ${b.cedula}`}</dd>
          <dt>Concepto</dt><dd>{cfg.nombre_bono} {cfg.anio} · Bono N.º {num(b.numero)}</dd>
          <dt>Valor</dt><dd style={{ fontSize: "1.2rem", color: "var(--azul)" }}>{fmt(p.valor)}</dd>
          <dt>Medio de pago</dt><dd>{p.metodo}{p.referencia && ` · Ref. ${p.referencia}`}</dd>
          <dt>Total abonado</dt><dd>{fmt(b.pagado)} ({b.cuotas} de {cfg.num_cuotas} cuotas)</dd>
          <dt>Saldo pendiente</dt><dd>{fmt(b.saldo)}</dd>
          <dt>Recibió</dt><dd>{p.usuario}</dd>
        </dl>
        <p style={{ fontSize: ".8rem", color: "var(--suave)", marginTop: 18, textAlign: "center" }}>
          «Todos somos responsables del presente y del futuro de la parroquia» · ¡Gracias por su generosidad!
        </p>
        <div className="acciones noprint" style={{ justifyContent: "center", marginTop: 12 }}>
          <Imprimir texto="Imprimir recibo" />
          {!p.anulado && <BotonWa oro url={wa} texto="Enviar gracias por WhatsApp" />}
          <Link className="btn sec" href={`/bonos/${b.numero}`}>Ver bono</Link>
        </div>
      </div>
    </div>
  );
}
