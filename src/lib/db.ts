import { Pool, types } from "pg";

// Las fechas (DATE) se manejan como texto 'YYYY-MM-DD' para evitar líos de zona horaria
types.setTypeParser(1082, (v: string) => v);
// BIGINT (sumas) como número
types.setTypeParser(20, (v: string) => Number(v));
types.setTypeParser(1700, (v: string) => Number(v));

// Acepta DATABASE_URL, POSTGRES_URL o cualquier variable con prefijo que cree la integración de Neon (p. ej. STORAGE_URL)
function buscarUrl(): string {
  const e = process.env;
  const directas = [e.DATABASE_URL, e.POSTGRES_URL, e.NEON_DATABASE_URL];
  for (const v of directas) if (v && /^postgres(ql)?:\/\//.test(v)) return v;
  const claves = Object.keys(e).filter((k) => /(DATABASE_URL|POSTGRES_URL|_URL)$/.test(k) && !/UNPOOLED|NON_POOLING|NO_SSL/.test(k));
  for (const k of claves) { const v = e[k]; if (v && /^postgres(ql)?:\/\//.test(v)) return v; }
  for (const v of Object.values(e)) if (v && /^postgres(ql)?:\/\//.test(v)) return v;
  return "";
}
const url = buscarUrl();

declare global {
  // eslint-disable-next-line no-var
  var __pool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __schema: Promise<void> | undefined;
}

function pool(): Pool {
  if (!url) throw new Error("No se encontró la conexión a PostgreSQL. Cree la base de datos Neon en Vercel (Almacenamiento), conéctela al proyecto y vuelva a desplegar.");
  if (!global.__pool) {
    const local = /localhost|127\.0\.0\.1/.test(url);
    global.__pool = new Pool({
      connectionString: url,
      ssl: local ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return global.__pool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS config (
  id INT PRIMARY KEY DEFAULT 1,
  parroquia TEXT NOT NULL DEFAULT 'Parroquia Madre del Salvador',
  subtitulo TEXT NOT NULL DEFAULT 'Arquidiócesis de Medellín',
  nombre_bono TEXT NOT NULL DEFAULT 'Bono de la Solidaridad Parroquial',
  anio INT NOT NULL DEFAULT 2027,
  nit TEXT NOT NULL DEFAULT '',
  direccion TEXT NOT NULL DEFAULT '',
  telefono TEXT NOT NULL DEFAULT '',
  cuenta TEXT NOT NULL DEFAULT '',
  valor_bono INT NOT NULL DEFAULT 150000,
  num_cuotas INT NOT NULL DEFAULT 10,
  numero_min INT NOT NULL DEFAULT 0,
  numero_max INT NOT NULL DEFAULT 999,
  CHECK (id = 1)
);
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  usuario TEXT UNIQUE NOT NULL,
  nombre TEXT NOT NULL,
  hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'operador',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bonos (
  id SERIAL PRIMARY KEY,
  numero INT UNIQUE NOT NULL,
  titular TEXT NOT NULL,
  cedula TEXT NOT NULL DEFAULT '',
  telefono TEXT NOT NULL DEFAULT '',
  direccion TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  vendedor TEXT NOT NULL DEFAULT '',
  fecha_venta DATE NOT NULL DEFAULT CURRENT_DATE,
  anulado BOOLEAN NOT NULL DEFAULT FALSE,
  extraviado BOOLEAN NOT NULL DEFAULT FALSE,
  extraviado_fecha DATE,
  notas TEXT NOT NULL DEFAULT '',
  creado TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pagos (
  id SERIAL PRIMARY KEY,
  bono_id INT NOT NULL REFERENCES bonos(id) ON DELETE CASCADE,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  valor INT NOT NULL CHECK (valor > 0),
  metodo TEXT NOT NULL DEFAULT 'Efectivo',
  referencia TEXT NOT NULL DEFAULT '',
  notas TEXT NOT NULL DEFAULT '',
  usuario TEXT NOT NULL DEFAULT '',
  anulado BOOLEAN NOT NULL DEFAULT FALSE,
  creado TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pagos_bono_idx ON pagos(bono_id);
CREATE TABLE IF NOT EXISTS sorteos (
  id SERIAL PRIMARY KEY,
  fecha DATE NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'Mensual',
  premio INT NOT NULL,
  cuotas_requeridas INT NOT NULL DEFAULT 0,
  numero_ganador TEXT,
  bono_ganador_id INT REFERENCES bonos(id) ON DELETE SET NULL,
  ganador_habil BOOLEAN,
  entregado BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_entrega DATE,
  notas TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS bitacora (
  id SERIAL PRIMARY KEY,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
  usuario TEXT NOT NULL,
  accion TEXT NOT NULL
);
INSERT INTO config (id) VALUES (1) ON CONFLICT DO NOTHING;
ALTER TABLE config ADD COLUMN IF NOT EXISTS wa_auto BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE config ADD COLUMN IF NOT EXISTS wa_dias_antes INT NOT NULL DEFAULT 5;
ALTER TABLE config ADD COLUMN IF NOT EXISTS wa_min_dias INT NOT NULL DEFAULT 7;
ALTER TABLE config ADD COLUMN IF NOT EXISTS wa_confirmar_pago BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE config ADD COLUMN IF NOT EXISTS msg_registro TEXT NOT NULL DEFAULT $m$Hola {nombre} 🙏, le saludamos de la {parroquia}.
Su Bono de la Solidaridad N.º {numero} quedó registrado a su nombre.
Valor: {valor_bono} en {num_cuotas} cuotas de {valor_cuota}.
Abonado: {pagado} · Saldo: {saldo}.
Recuerde estar al día para participar en los sorteos. ¡Gracias por su generosidad!$m$;
ALTER TABLE config ADD COLUMN IF NOT EXISTS msg_pago TEXT NOT NULL DEFAULT $m$Hola {nombre} 🙏, la {parroquia} le agradece su aporte de {valor_pago} para el bono N.º {numero} (recibo N.º {recibo} del {fecha_pago}).
Total abonado: {pagado} ({cuotas} de {num_cuotas} cuotas).
Saldo pendiente: {saldo}.
¡Dios le bendiga!$m$;
ALTER TABLE config ADD COLUMN IF NOT EXISTS msg_recordatorio TEXT NOT NULL DEFAULT $m$Hola {nombre}, le saludamos de la {parroquia} 🙏.
Le recordamos que el próximo sorteo es el {fecha_sorteo} por {premio_sorteo}.
Su bono N.º {numero} lleva {cuotas} de {num_cuotas} cuotas pagas (saldo {saldo}).
Para participar debe tener al menos {cuotas_sorteo} cuota(s); le faltan {falta_cuotas} por {falta_valor}.
Puede pagar en el despacho parroquial o en la cuenta {cuenta}. ¡Gracias!$m$;
ALTER TABLE config ADD COLUMN IF NOT EXISTS msg_atrasado TEXT NOT NULL DEFAULT $m$Hola {nombre}, le saludamos de la {parroquia}.
Su bono N.º {numero} se encuentra atrasado: tiene {cuotas_debidas} cuota(s) pendiente(s) por {valor_debido}.
Póngase al día para no perder la oportunidad de ganar en el sorteo del {fecha_sorteo} ({premio_sorteo}).
Puede pagar en el despacho parroquial o en la cuenta {cuenta}. ¡Dios le bendiga!$m$;
CREATE TABLE IF NOT EXISTS mensajes (
  id SERIAL PRIMARY KEY,
  bono_id INT REFERENCES bonos(id) ON DELETE SET NULL,
  tipo TEXT NOT NULL,
  telefono TEXT NOT NULL,
  texto TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'pendiente',
  wamid TEXT,
  error TEXT NOT NULL DEFAULT '',
  usuario TEXT NOT NULL DEFAULT '',
  creado TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mensajes_wamid_idx ON mensajes(wamid);
CREATE INDEX IF NOT EXISTS mensajes_bono_idx ON mensajes(bono_id);
`;

// Calendario sugerido 2027 (últimos viernes de mes, Lotería de Medellín). Editable desde la app.
const SORTEOS_INICIALES: [string, string, number, number][] = [
  ["2027-02-26", "Mensual", 500000, 1],
  ["2027-03-26", "Mensual", 500000, 2],
  ["2027-04-30", "Mensual", 500000, 3],
  ["2027-05-28", "Mensual", 500000, 4],
  ["2027-06-25", "Especial", 5000000, 5],
  ["2027-07-30", "Mensual", 500000, 6],
  ["2027-08-27", "Mensual", 500000, 7],
  ["2027-09-24", "Mensual", 500000, 8],
  ["2027-10-29", "Mensual", 500000, 9],
  ["2027-11-26", "Mayor", 35000000, 10],
];

async function ensureSchema() {
  if (!global.__schema) {
    global.__schema = (async () => {
      const c = await pool().connect();
      try {
        await c.query(SCHEMA);
        const { rows } = await c.query("SELECT count(*)::int AS n FROM sorteos");
        if (rows[0].n === 0) {
          for (const s of SORTEOS_INICIALES) {
            await c.query(
              "INSERT INTO sorteos (fecha, tipo, premio, cuotas_requeridas) VALUES ($1,$2,$3,$4)",
              s
            );
          }
        }
      } finally {
        c.release();
      }
    })().catch((e) => {
      global.__schema = undefined;
      throw e;
    });
  }
  return global.__schema;
}

export async function q<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const r = await pool().query(text, params);
  return r.rows as T[];
}

export async function q1<T = any>(text: string, params: unknown[] = []): Promise<T | undefined> {
  const rows = await q<T>(text, params);
  return rows[0];
}
