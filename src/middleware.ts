import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verificar } from "./lib/auth";

export async function middleware(req: NextRequest) {
  const s = await verificar(req.cookies.get(COOKIE)?.value);
  if (!s) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|_next|logo.png|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/).*)"],
};
