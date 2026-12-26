import { fmt, fecha, num, valorCuota, type BonoEstado, type Config, type Sorteo } from "./data";

export type TipoMensaje = "registro" | "pago" | "recordatorio" | "atrasado";

export const TIPOS: { tipo: TipoMensaje; campo: keyof Config; titulo: string; ayuda: string }[] = [
  { tipo: "registro", campo: "msg_registro", titulo: "Bono registrado", ayuda: "Al vender o registrar un bono nuevo." },
  { tipo: "pago", campo: "msg_pago", titulo: "Gracias por su pago", ayuda: "Después de registrar un pago (también desde el recibo)." },
  { tipo: "recordatorio", campo: "msg_recordatorio", titulo: "Recordatorio de pago", ayuda: "Antes de un sorteo, para quienes aún no juegan." },
  { tipo: "atrasado", campo: "msg_atrasado", titulo: "Bono atrasado", ayuda: "Para quienes deben cuotas vencidas." },
];

export const VARIABLES: [string, string][] = [
  ["{nombre}", "Primer nombre del titular"],
  ["{nombre_completo}", "Nombre completo"],
  ["{numero}", "Número del bono (ej. 158)"],
  ["{parroquia}", "Nombre de la parroquia"],
  ["{valor_bono}", "Valor total del bono"],
  ["{num_cuotas}", "Número de cuotas"],
  ["{valor_cuota}", "Valor de una cuota"],
  ["{pagado}", "Total abonado"],
  ["{cuotas}", "Cuotas pagadas"],
  ["{saldo}", "Saldo pendiente"],
  ["{cuotas_debidas}", "Cuotas vencidas (atrasado)"],
  ["{valor_debido}", "Valor vencido (atrasado)"],
  ["{fecha_sorteo}", "Fecha del próximo sorteo"],
  ["{premio_sorteo}", "Premio del próximo sorteo"],
  ["{cuotas_sorteo}", "Cuotas que exige ese sorteo"],
  ["{falta_cuotas}", "Cuotas que le faltan para jugarlo"],
  ["{falta_valor}", "Valor que le falta para jugarlo"],
  ["{valor_pago}", "Valor del pago (mensaje de gracias)"],
  ["{recibo}", "Número de recibo"],
  ["{fecha_pago}", "Fecha del pago"],
  ["{cuenta}", "Cuenta bancaria de la parroquia"],
  ["{telefono_parroquia}", "Teléfono de la parroquia"],
];

/** Celular colombiano a formato internacional para wa.me: 3001234567 -> 573001234567 */
export function telefonoWa(t: string): string | null {
  const d = (t || "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("3")) return "57" + d;
  if (d.length === 12 && d.startsWith("573")) return d;
  if (d.length >= 11 && d.length <= 15 && !d.startsWith("0")) return d;
  return null;
}

export function variables(b: BonoEstado, cfg: Config, sorteo?: Sorteo | null, pago?: { id: number; valor: number; fecha: string }) {
  const vc = valorCuota(cfg);
  let faltaC = 0, faltaV = 0;
  if (sorteo) {
    const total = sorteo.cuotas_requeridas >= cfg.num_cuotas;
    faltaC = total ? cfg.num_cuotas - b.cuotas : Math.max(0, sorteo.cuotas_requeridas - b.cuotas);
    faltaV = total ? b.saldo : Math.max(0, Math.min(b.saldo, sorteo.cuotas_requeridas * vc - b.pagado));
  }
  return {
    nombre: b.titular.trim().split(/\s+/)[0] || b.titular,
    nombre_completo: b.titular,
    numero: num(b.numero),
    parroquia: cfg.parroquia,
    valor_bono: fmt(cfg.valor_bono),
    num_cuotas: String(cfg.num_cuotas),
    valor_cuota: fmt(vc),
    pagado: fmt(b.pagado),
    cuotas: String(b.cuotas),
    saldo: fmt(b.saldo),
    cuotas_debidas: String(b.cuotas_debidas),
    valor_debido: fmt(b.valor_debido),
    fecha_sorteo: sorteo ? fecha(sorteo.fecha) : "próximo sorteo",
    premio_sorteo: sorteo ? fmt(sorteo.premio) : "",
    cuotas_sorteo: sorteo ? (sorteo.cuotas_requeridas >= cfg.num_cuotas ? `todas las ${cfg.num_cuotas}` : String(sorteo.cuotas_requeridas)) : "",
    falta_cuotas: String(faltaC),
    falta_valor: fmt(faltaV),
    valor_pago: pago ? fmt(pago.valor) : "",
    recibo: pago ? String(pago.id).padStart(5, "0") : "",
    fecha_pago: pago ? fecha(pago.fecha) : "",
    cuenta: cfg.cuenta || "de la parroquia",
    telefono_parroquia: cfg.telefono || "",
  } as Record<string, string>;
}

export function llenar(plantilla: string, vars: Record<string, string>) {
  return plantilla.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

/** Enlace que abre WhatsApp con el mensaje ya escrito. null si el teléfono no sirve. */
export function enlaceWa(telefono: string, texto: string): string | null {
  const t = telefonoWa(telefono);
  return t ? `https://wa.me/${t}?text=${encodeURIComponent(texto)}` : null;
}

export function mensaje(tipo: TipoMensaje, b: BonoEstado, cfg: Config, sorteo?: Sorteo | null, pago?: { id: number; valor: number; fecha: string }) {
  const campo = TIPOS.find((x) => x.tipo === tipo)!.campo;
  const texto = llenar(String(cfg[campo] ?? ""), variables(b, cfg, sorteo, pago));
  return { texto, url: enlaceWa(b.telefono, texto) };
}
