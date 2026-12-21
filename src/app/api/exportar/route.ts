import { NextRequest } from "next/server";
import { q } from "@/lib/db";
import { getBonos, getConfig, num } from "@/lib/data";
import { cookies } from "next/headers";
import { COOKIE, verificar } from "@/lib/auth";

export const dynamic = "force-dynamic";

const celda = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[";\n,]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s;
};
const csv = (filas: unknown[][]) => "\uFEFF" + filas.map((f) => f.map(celda).join(";")).join("\r\n");

export async function GET(req: NextRequest) {
  if (!(await verificar((await cookies()).get(COOKIE)?.value))) return new Response("No autorizado", { status: 401 });
  const sp = req.nextUrl.searchParams;
  const tipo = sp.get("tipo") || "bonos";
  const cfg = await getConfig();
  let filas: unknown[][] = [];

  if (tipo === "pagos") {
    const desde = sp.get("desde") || "1900-01-01", hasta = sp.get("hasta") || "2999-12-31";
    const pagos = await q(
      `SELECT p.*, b.numero, b.titular, b.cedula FROM pagos p JOIN bonos b ON b.id=p.bono_id WHERE p.fecha BETWEEN $1 AND $2 ORDER BY p.fecha, p.id`,
      [desde, hasta]
    );
    filas = [["Recibo", "Fecha", "Bono", "Titular", "Cédula", "Valor", "Medio", "Referencia", "Registró", "Anulado", "Notas"],
      ...pagos.map((p: any) => [p.id, p.fecha, num(p.numero), p.titular, p.cedula, p.valor, p.metodo, p.referencia, p.usuario, p.anulado ? "Sí" : "No", p.notas])];
  } else {
    let bonos = await getBonos();
    if (tipo === "morosos") bonos = bonos.filter((b) => b.estado === "Atrasado");
    filas = [["Número", "Titular", "Cédula", "Teléfono", "Dirección", "Correo", "Vendedor", "Fecha venta", "Pagado", "Cuotas", "Saldo", "Debe para estar al día", "Último pago", "Estado", "Extraviado", "Notas"],
      ...bonos.map((b) => [num(b.numero), b.titular, b.cedula, b.telefono, b.direccion, b.email, b.vendedor, b.fecha_venta, b.pagado, `${b.cuotas}/${cfg.num_cuotas}`, b.saldo, b.valor_debido, b.ultimo_pago ?? "", b.estado, b.extraviado ? "Sí" : "No", b.notas])];
  }
  return new Response(csv(filas), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${tipo}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
