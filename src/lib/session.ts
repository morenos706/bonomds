import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, verificar, type Sesion } from "./auth";

export async function sesion(): Promise<Sesion> {
  const s = await verificar((await cookies()).get(COOKIE)?.value);
  if (!s) redirect("/login");
  return s;
}

export async function soloAdmin(): Promise<Sesion> {
  const s = await sesion();
  if (s.rol !== "admin") redirect("/?error=" + encodeURIComponent("Solo un administrador puede hacer esto."));
  return s;
}
