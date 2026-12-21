import { SignJWT, jwtVerify } from "jose";

export type Sesion = { id: number; usuario: string; nombre: string; rol: "admin" | "operador" };
export const COOKIE = "sesion_bonos";

function secret() {
  const s = process.env.SESSION_SECRET || process.env.DATABASE_URL || process.env.POSTGRES_URL || "dev-secret";
  return new TextEncoder().encode(s);
}

export async function firmar(s: Sesion) {
  return new SignJWT(s as any).setProtectedHeader({ alg: "HS256" }).setExpirationTime("12h").sign(secret());
}

export async function verificar(token?: string): Promise<Sesion | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as Sesion;
  } catch {
    return null;
  }
}
