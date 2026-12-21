"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { q, q1 } from "@/lib/db";
import { COOKIE, firmar } from "@/lib/auth";
import { sesion, soloAdmin } from "@/lib/session";
import { getConfig, getBonos, getSorteos, habilParaSorteo, hoy, type Sorteo } from "@/lib/data";
import { enviarConfirmacionPago, enviarRecordatorio, enviarLote, pendientesProximoSorteo, waConfigurado } from "@/lib/whatsapp";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(String(f.get(k) ?? "").replace(/[^\d-]/g, "")) || 0;
const err = (path: string, msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
const ok = (path: string, msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}ok=${encodeURIComponent(msg)}`);
const log = (usuario: string, accion: string) => q("INSERT INTO bitacora (usuario, accion) VALUES ($1,$2)", [usuario, accion]);

/* ---------- Sesión ---------- */
export async function login(f: FormData) {
  const usuario = t(f, "usuario").toLowerCase();
  const u = await q1("SELECT * FROM usuarios WHERE usuario=$1 AND activo", [usuario]);
  if (!u || !(await bcrypt.compare(t(f, "clave"), u.hash))) err("/login", "Usuario o contraseña incorrectos.");
  const token = await firmar({ id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12 });
  redirect("/");
}

export async function crearPrimerAdmin(f: FormData) {
  const hay = await q1<{ n: number }>("SELECT count(*)::int AS n FROM usuarios");
  if (hay!.n > 0) err("/login", "Ya existe un administrador.");
  const clave = t(f, "clave");
  if (clave.length < 6) err("/login", "La contraseña debe tener al menos 6 caracteres.");
  await q("INSERT INTO usuarios (usuario, nombre, hash, rol) VALUES ($1,$2,$3,'admin')", [
    t(f, "usuario").toLowerCase(), t(f, "nombre"), await bcrypt.hash(clave, 10),
  ]);
  await login(f);
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}

/* ---------- Bonos ---------- */
export async function crearBono(f: FormData) {
  const s = await sesion();
  const cfg = await getConfig();
  const numero = n(f, "numero");
  if (numero < cfg.numero_min || numero > cfg.numero_max) err("/bonos/nuevo", `El número debe estar entre ${cfg.numero_min} y ${cfg.numero_max}.`);
  if (!t(f, "titular")) err("/bonos/nuevo", "Escriba el nombre del titular.");
  if (await q1("SELECT 1 FROM bonos WHERE numero=$1", [numero])) err("/bonos/nuevo", `El bono ${numero} ya está registrado.`);
  const b = await q1(
    `INSERT INTO bonos (numero, titular, cedula, telefono, direccion, email, vendedor, fecha_venta, notas)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [numero, t(f, "titular"), t(f, "cedula"), t(f, "telefono"), t(f, "direccion"), t(f, "email"), t(f, "vendedor"), t(f, "fecha_venta") || hoy(), t(f, "notas")]
  );
  const abono = n(f, "pago_inicial");
  if (abono > 0) {
    await q("INSERT INTO pagos (bono_id, fecha, valor, metodo, usuario) VALUES ($1,$2,$3,$4,$5)", [b.id, t(f, "fecha_venta") || hoy(), abono, t(f, "metodo") || "Efectivo", s.nombre]);
    await enviarConfirmacionPago(b.id, abono, s.nombre);
  }
  await log(s.nombre, `Registró bono ${numero} a ${t(f, "titular")}`);
  revalidatePath("/");
  ok(`/bonos/${numero}`, "Bono registrado.");
}

export async function editarBono(f: FormData) {
  const s = await sesion();
  const numero = n(f, "numero");
  await q(
    `UPDATE bonos SET titular=$2, cedula=$3, telefono=$4, direccion=$5, email=$6, vendedor=$7, fecha_venta=$8, notas=$9 WHERE numero=$1`,
    [numero, t(f, "titular"), t(f, "cedula"), t(f, "telefono"), t(f, "direccion"), t(f, "email"), t(f, "vendedor"), t(f, "fecha_venta") || hoy(), t(f, "notas")]
  );
  await log(s.nombre, `Editó datos del bono ${numero}`);
  ok(`/bonos/${numero}`, "Datos actualizados.");
}

export async function marcarExtraviado(f: FormData) {
  const s = await sesion();
  const numero = n(f, "numero");
  const v = t(f, "valor") === "1";
  await q("UPDATE bonos SET extraviado=$2, extraviado_fecha=$3 WHERE numero=$1", [numero, v, v ? t(f, "fecha") || hoy() : null]);
  await log(s.nombre, `${v ? "Reportó extraviado" : "Quitó reporte de extravío"} bono ${numero}`);
  ok(`/bonos/${numero}`, v ? "Extravío registrado. Recuerde exigir la carta autenticada." : "Reporte de extravío retirado.");
}

export async function anularBono(f: FormData) {
  const s = await soloAdmin();
  const numero = n(f, "numero");
  const v = t(f, "valor") === "1";
  await q("UPDATE bonos SET anulado=$2 WHERE numero=$1", [numero, v]);
  await log(s.nombre, `${v ? "Anuló" : "Reactivó"} bono ${numero}`);
  ok(`/bonos/${numero}`, v ? "Bono anulado." : "Bono reactivado.");
}

export async function eliminarBono(f: FormData) {
  const s = await soloAdmin();
  const numero = n(f, "numero");
  await q("DELETE FROM bonos WHERE numero=$1", [numero]);
  await log(s.nombre, `Eliminó bono ${numero} y sus pagos`);
  ok("/bonos", `Bono ${numero} eliminado.`);
}

/* ---------- Pagos ---------- */
export async function registrarPago(f: FormData) {
  const s = await sesion();
  const volver = t(f, "volver") || "/pagos";
  const numero = n(f, "numero");
  const valor = n(f, "valor");
  const b = await q1("SELECT id, anulado FROM bonos WHERE numero=$1", [numero]);
  if (!b) err(volver, `El bono ${numero} no está registrado. Regístrelo primero.`);
  if (b.anulado) err(volver, `El bono ${numero} está anulado.`);
  if (valor <= 0) err(volver, "Escriba un valor válido.");
  const cfg = await getConfig();
  const ya = await q1<{ s: number }>("SELECT COALESCE(SUM(valor),0)::int AS s FROM pagos WHERE bono_id=$1 AND NOT anulado", [b.id]);
  if (ya!.s + valor > cfg.valor_bono) err(volver, `Ese pago supera el valor del bono. Saldo pendiente: $${(cfg.valor_bono - ya!.s).toLocaleString("es-CO")}.`);
  const p = await q1(
    "INSERT INTO pagos (bono_id, fecha, valor, metodo, referencia, notas, usuario) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id",
    [b.id, t(f, "fecha") || hoy(), valor, t(f, "metodo") || "Efectivo", t(f, "referencia"), t(f, "notas"), s.nombre]
  );
  await log(s.nombre, `Pago de $${valor.toLocaleString("es-CO")} al bono ${numero}`);
  await enviarConfirmacionPago(b.id, valor, s.nombre);
  revalidatePath("/");
  ok(volver, `Pago registrado (recibo N.º ${p.id}).`);
}

export async function anularPago(f: FormData) {
  const s = await soloAdmin();
  const id = n(f, "id");
  const p = await q1("UPDATE pagos SET anulado=TRUE, notas = notas || ' [Anulado por ' || $2 || ']' WHERE id=$1 RETURNING bono_id", [id, s.nombre]);
  await log(s.nombre, `Anuló el recibo ${id}`);
  const b = await q1("SELECT numero FROM bonos WHERE id=$1", [p?.bono_id]);
  ok(b ? `/bonos/${b.numero}` : "/pagos", `Recibo ${id} anulado.`);
}

/* ---------- Sorteos ---------- */
export async function guardarSorteo(f: FormData) {
  const s = await soloAdmin();
  const id = n(f, "id");
  const vals = [t(f, "fecha"), t(f, "tipo"), n(f, "premio"), n(f, "cuotas_requeridas"), t(f, "notas")];
  if (!vals[0]) err("/sorteos", "Indique la fecha del sorteo.");
  if (id) await q("UPDATE sorteos SET fecha=$1, tipo=$2, premio=$3, cuotas_requeridas=$4, notas=$5 WHERE id=$6", [...vals, id]);
  else await q("INSERT INTO sorteos (fecha, tipo, premio, cuotas_requeridas, notas) VALUES ($1,$2,$3,$4,$5)", vals);
  await log(s.nombre, `${id ? "Editó" : "Creó"} sorteo del ${vals[0]}`);
  ok("/sorteos", "Sorteo guardado.");
}

export async function eliminarSorteo(f: FormData) {
  const s = await soloAdmin();
  await q("DELETE FROM sorteos WHERE id=$1", [n(f, "id")]);
  await log(s.nombre, `Eliminó sorteo ${n(f, "id")}`);
  ok("/sorteos", "Sorteo eliminado.");
}

export async function registrarResultado(f: FormData) {
  const s = await soloAdmin();
  const id = n(f, "id");
  const raw = t(f, "numero_ganador").replace(/\D/g, "");
  if (!raw) {
    await q("UPDATE sorteos SET numero_ganador=NULL, bono_ganador_id=NULL, ganador_habil=NULL, entregado=FALSE, fecha_entrega=NULL WHERE id=$1", [id]);
    ok("/sorteos", "Resultado borrado.");
  }
  const tres = raw.slice(-3).padStart(3, "0");
  const sorteo = await q1<Sorteo>("SELECT * FROM sorteos WHERE id=$1", [id]);
  const cfg = await getConfig();
  const b = await q1("SELECT id, titular FROM bonos WHERE numero=$1", [Number(tres)]);
  let habil = false;
  if (b && sorteo) habil = (await habilParaSorteo(b.id, sorteo, cfg)).habil;
  await q("UPDATE sorteos SET numero_ganador=$2, bono_ganador_id=$3, ganador_habil=$4 WHERE id=$1", [id, tres, b?.id ?? null, b ? habil : null]);
  await log(s.nombre, `Resultado sorteo ${sorteo?.fecha}: ${tres}`);
  const msg = !b ? `El número ${tres} no fue vendido: el premio queda para la parroquia.`
    : habil ? `¡Ganador! Bono ${tres} — ${b.titular}.`
    : `El bono ${tres} (${b.titular}) NO estaba al día a la fecha del sorteo: no juega.`;
  ok("/sorteos", msg);
}

export async function marcarEntregado(f: FormData) {
  const s = await soloAdmin();
  const v = t(f, "valor") === "1";
  await q("UPDATE sorteos SET entregado=$2, fecha_entrega=$3 WHERE id=$1", [n(f, "id"), v, v ? hoy() : null]);
  await log(s.nombre, `${v ? "Marcó entregado" : "Desmarcó entrega"} premio sorteo ${n(f, "id")}`);
  ok("/sorteos", v ? "Premio marcado como entregado." : "Entrega desmarcada.");
}

/* ---------- Configuración y usuarios ---------- */
export async function guardarConfig(f: FormData) {
  const s = await soloAdmin();
  const cuotas = Math.max(1, n(f, "num_cuotas"));
  await q(
    `UPDATE config SET parroquia=$1, subtitulo=$2, nombre_bono=$3, anio=$4, nit=$5, direccion=$6, telefono=$7, cuenta=$8,
       valor_bono=$9, num_cuotas=$10, numero_min=$11, numero_max=$12 WHERE id=1`,
    [t(f, "parroquia"), t(f, "subtitulo"), t(f, "nombre_bono"), n(f, "anio"), t(f, "nit"), t(f, "direccion"), t(f, "telefono"), t(f, "cuenta"),
     n(f, "valor_bono"), cuotas, n(f, "numero_min"), n(f, "numero_max")]
  );
  await log(s.nombre, "Actualizó la configuración");
  ok("/configuracion", "Configuración guardada.");
}

export async function crearUsuario(f: FormData) {
  const s = await soloAdmin();
  const clave = t(f, "clave");
  if (clave.length < 6) err("/configuracion", "La contraseña debe tener al menos 6 caracteres.");
  const usuario = t(f, "usuario").toLowerCase();
  if (await q1("SELECT 1 FROM usuarios WHERE usuario=$1", [usuario])) err("/configuracion", "Ese usuario ya existe.");
  await q("INSERT INTO usuarios (usuario, nombre, hash, rol) VALUES ($1,$2,$3,$4)", [usuario, t(f, "nombre"), await bcrypt.hash(clave, 10), t(f, "rol") === "admin" ? "admin" : "operador"]);
  await log(s.nombre, `Creó usuario ${usuario}`);
  ok("/configuracion", "Usuario creado.");
}

export async function cambiarClave(f: FormData) {
  const s = await sesion();
  const id = n(f, "id") || s.id;
  if (id !== s.id && s.rol !== "admin") err("/configuracion", "No autorizado.");
  const clave = t(f, "clave");
  if (clave.length < 6) err("/configuracion", "La contraseña debe tener al menos 6 caracteres.");
  await q("UPDATE usuarios SET hash=$2 WHERE id=$1", [id, await bcrypt.hash(clave, 10)]);
  ok("/configuracion", "Contraseña actualizada.");
}

export async function activarUsuario(f: FormData) {
  const s = await soloAdmin();
  const id = n(f, "id");
  if (id === s.id) err("/configuracion", "No puede desactivarse a sí mismo.");
  await q("UPDATE usuarios SET activo = NOT activo WHERE id=$1", [id]);
  ok("/configuracion", "Usuario actualizado.");
}

/* ---------- WhatsApp ---------- */
export async function guardarConfigWhatsapp(f: FormData) {
  const s = await soloAdmin();
  await q("UPDATE config SET wa_auto=$1, wa_dias_antes=$2, wa_min_dias=$3, wa_confirmar_pago=$4 WHERE id=1", [
    f.get("wa_auto") === "on", Math.max(0, n(f, "wa_dias_antes")), Math.max(1, n(f, "wa_min_dias")), f.get("wa_confirmar_pago") === "on",
  ]);
  await log(s.nombre, "Actualizó la configuración de WhatsApp");
  ok("/recordatorios", "Configuración de WhatsApp guardada.");
}

export async function enviarRecordatorioBono(f: FormData) {
  const s = await sesion();
  const numero = n(f, "numero");
  const volver = `/bonos/${numero}`;
  if (!waConfigurado()) err(volver, "WhatsApp no está configurado. Vea la sección Recordatorios.");
  const [cfg, sorteos, [b]] = await Promise.all([getConfig(), getSorteos(), getBonos("WHERE b.numero=$1", [numero])]);
  const sorteo = sorteos.find((x) => x.fecha >= hoy());
  if (!b || !sorteo) err(volver, "No hay un próximo sorteo para recordar.");
  const r = await enviarRecordatorio(b, sorteo!, cfg, s.nombre);
  await log(s.nombre, `Recordatorio WhatsApp al bono ${numero}: ${r.ok ? "enviado" : "falló"}`);
  r.ok ? ok(volver, "Recordatorio enviado por WhatsApp.") : err(volver, `No se pudo enviar: ${r.error}`);
}

export async function enviarRecordatoriosSeleccionados(f: FormData) {
  const s = await soloAdmin();
  if (!waConfigurado()) err("/recordatorios", "WhatsApp no está configurado.");
  const ids = new Set(f.getAll("bono").map((x) => Number(x)));
  if (ids.size === 0) err("/recordatorios", "Seleccione al menos un bono.");
  const { cfg, sorteo, lista } = await pendientesProximoSorteo();
  if (!sorteo) err("/recordatorios", "No hay un próximo sorteo.");
  const elegidos = lista.filter((b) => ids.has(b.id));
  const r = await enviarLote(elegidos, (b) => enviarRecordatorio(b, sorteo!, cfg, s.nombre));
  await log(s.nombre, `Envió ${r.ok} recordatorios por WhatsApp (${r.fallo} fallidos)`);
  (r.fallo ? err : ok)("/recordatorios", `Enviados: ${r.ok}. Fallidos: ${r.fallo}${r.fallo ? " (vea el detalle en el historial)" : ""}.`);
}
