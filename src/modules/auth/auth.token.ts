import { SignJWT } from "jose";
import { config } from "../../shared/config.ts";
import type { Rol } from "./auth.repository.ts";

export interface IdentidadToken {
  id_usuario: number;
  rol: Rol;
}

export async function firmarToken(usuario: IdentidadToken): Promise<string> {
  return new SignJWT({ rol: usuario.rol })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(String(usuario.id_usuario))
    .setIssuer("jokagi-backend")
    .setAudience("jokagi-frontend")
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(new TextEncoder().encode(config.jwtSecret));
}
