import { q, q1 } from "./db";

export type Config = {
  parroquia: string; subtitulo: string; nombre_bono: string; anio: number;
  nit: string; direccion: string; telefono: string; cuenta: string;
  valor_bono: number; num_cuotas: number; numero_min: number; numero_max: number;
  wa_auto: boolean; wa_dias_antes: number; wa_min_dias: number; wa_confirmar_pago: boolean;
};
export type Sorteo = {
  id: number; fecha: string; tipo: string; premio: number; cuotas_requeridas: number;
  numero_ganador: string | null; bono_ganador_id: number | null; ganador_habil: boolean | null;
  entregado: boolean; fecha_entrega: string | null; notas: string;
};
export type Bono = {
  id: number; numero: number; titular: string; cedula: string; telefono: string;
  direccion: string; email: string; vendedor: string; fecha_venta: string;
  anulado: boolean; extraviado: boolean; extraviado_fecha: string | null; notas: string;
};
export type BonoEstado = Bono & {
  pagado: number; ultimo_pago: string | null; cuotas: number; saldo: number;
  estado: "Pagado" | "Al día" | "Atrasado" | "Anulado"; cuotas_debidas: number; valor_debido: number;
};

export const valorCuota = (c: Config) => Math.round(c.valor_bono / c.num_cuotas);

export function hoy(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

export const getConfig = () => q1<Config>("SELECT * FROM config WHERE id=1") as Promise<Config>;
export const getSorteos = () => q<Sorteo>("SELECT * FROM sorteos ORDER BY fecha, id");

/** Cuotas que a la fecha ya debieron estar pagas (requisito del último sorteo ya jugado). */
export function cuotasExigidas(sorteos: Sorteo[], fecha = hoy()): number {
  let n = 0;
  for (const s of sorteos) if (s.fecha <= fecha) n = Math.max(n, s.cuotas_requeridas);
  return n;
}

export async function getBonos(where = "", params: unknown[] = []): Promise<BonoEstado[]> {
  const [cfg, sorteos] = await Promise.all([getConfig(), getSorteos()]);
  const rows = await q<Bono & { pagado: number; ultimo_pago: string | null }>(
    `SELECT b.*, COALESCE(SUM(p.valor) FILTER (WHERE NOT p.anulado),0)::int AS pagado,
            MAX(p.fecha) FILTER (WHERE NOT p.anulado) AS ultimo_pago
       FROM bonos b LEFT JOIN pagos p ON p.bono_id=b.id
       ${where} GROUP BY b.id ORDER BY b.numero`,
    params
  );
  const exig = cuotasExigidas(sorteos);
  return rows.map((b) => calcEstado(b, cfg, exig));
}

export function calcEstado(b: Bono & { pagado: number; ultimo_pago: string | null }, cfg: Config, exig: number): BonoEstado {
  const vc = valorCuota(cfg);
  const cuotas = Math.min(cfg.num_cuotas, Math.floor(b.pagado / vc));
  const saldo = Math.max(0, cfg.valor_bono - b.pagado);
  const cuotas_debidas = Math.max(0, exig - cuotas);
  const valor_debido = Math.max(0, Math.min(saldo, exig * vc - b.pagado));
  const estado = b.anulado ? "Anulado" : saldo === 0 ? "Pagado" : cuotas >= exig ? "Al día" : "Atrasado";
  return { ...b, cuotas, saldo, estado, cuotas_debidas, valor_debido };
}

/** ¿El bono juega en este sorteo? Cuenta solo pagos hechos hasta la fecha del sorteo. */
export async function habilParaSorteo(bonoId: number, s: Sorteo, cfg: Config) {
  const r = await q1<{ pagado: number; anulado: boolean }>(
    `SELECT b.anulado, COALESCE(SUM(p.valor) FILTER (WHERE NOT p.anulado AND p.fecha <= $2),0)::int AS pagado
       FROM bonos b LEFT JOIN pagos p ON p.bono_id=b.id WHERE b.id=$1 GROUP BY b.id`,
    [bonoId, s.fecha]
  );
  if (!r || r.anulado) return { habil: false, pagado: 0, cuotas: 0 };
  const vc = valorCuota(cfg);
  const cuotas = Math.min(cfg.num_cuotas, Math.floor(r.pagado / vc));
  const habil = s.cuotas_requeridas >= cfg.num_cuotas ? r.pagado >= cfg.valor_bono : cuotas >= s.cuotas_requeridas;
  return { habil, pagado: r.pagado, cuotas };
}

export const fmt = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n || 0)).toLocaleString("es-CO");
export const num = (n: number) => String(n).padStart(3, "0");
export function fecha(d: string | null | undefined) {
  if (!d) return "—";
  const [y, m, dd] = d.slice(0, 10).split("-");
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${Number(dd)} ${meses[Number(m) - 1]} ${y}`;
}

/** Ids de bonos que juegan un sorteo (una sola consulta). */
export async function habilesEnSorteo(s: Sorteo, cfg: Config): Promise<Set<number>> {
  const rows = await q<{ id: number; pagado: number }>(
    `SELECT b.id, COALESCE(SUM(p.valor) FILTER (WHERE NOT p.anulado AND p.fecha <= $1),0)::int AS pagado
       FROM bonos b LEFT JOIN pagos p ON p.bono_id=b.id WHERE NOT b.anulado GROUP BY b.id`,
    [s.fecha]
  );
  const vc = valorCuota(cfg);
  return new Set(rows.filter((r) =>
    s.cuotas_requeridas >= cfg.num_cuotas ? r.pagado >= cfg.valor_bono : Math.floor(r.pagado / vc) >= s.cuotas_requeridas
  ).map((r) => r.id));
}
