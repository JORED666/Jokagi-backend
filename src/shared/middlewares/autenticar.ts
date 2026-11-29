// Middleware "autenticar": revisa el token de sesión y guarda quién es el usuario.
// El front lo manda en cada petición como:  Authorization: Bearer <token>
import type { NextFunction, Request, Response } from "express";
import { errors, jwtVerify } from "jose";
import type { Rol } from "../../modules/auth/auth.repository.ts";
import { config } from "../config.ts";
import { ErrorApi } from "../errores.ts";

/** Lo que sabemos del usuario que hace la petición (sale del token). */
export interface UsuarioSesion {
  id_usuario: number;
  rol: Rol;
}

// Le enseña a TypeScript que req.usuario existe (lo llena este middleware)
declare module "express-serve-static-core" {
  interface Request {
    usuario?: UsuarioSesion;
  }
}

const ROLES: readonly Rol[] = ["cliente", "estilista", "administrador"];
const clave = new TextEncoder().encode(config.jwtSecret);

/** Revisa la firma, el emisor y el vencimiento del token y devuelve quién es. */
async function verificarToken(token: string): Promise<UsuarioSesion> {
  try {
    // Mismas reglas con las que se firmó en auth.token.ts
    const { payload } = await jwtVerify(token, clave, {
      algorithms: ["HS256"],
      issuer: "jokagi-backend",
      audience: "jokagi-frontend",
    });
    const id_usuario = Number(payload.sub);
    const rol = payload.rol as Rol;
    if (!Number.isInteger(id_usuario) || id_usuario <= 0 || !ROLES.includes(rol)) {
      throw new Error("Token con datos inválidos");
    }
    return { id_usuario, rol };
  } catch (error) {
    if (error instanceof errors.JWTExpired) {
      throw new ErrorApi("Tu sesión expiró. Vuelve a iniciar sesión", 401);
    }
    throw new ErrorApi("Tu sesión no es válida. Vuelve a iniciar sesión", 401);
  }
}

/** Lee "Authorization: Bearer <token>". Devuelve null si no viene. */
function tokenDe(req: Request): string | null {
  const [tipo, token] = (req.headers.authorization ?? "").split(" ");
  return tipo === "Bearer" && token ? token : null;
}

/** Ruta privada: sin token válido responde 401. */
export async function autenticar(req: Request, _res: Response, next: NextFunction) {
  const token = tokenDe(req);
  if (!token) throw new ErrorApi("Inicia sesión para continuar", 401);
  req.usuario = await verificarToken(token);
  next();
}

/** Ruta pública que cambia si hay sesión (ej. el admin ve más datos). Sin token, sigue como visitante. */
export async function sesionOpcional(req: Request, _res: Response, next: NextFunction) {
  const token = tokenDe(req);
  if (token) req.usuario = await verificarToken(token);
  next();
}

/** Para usar dentro de un controller protegido: devuelve el usuario de la sesión. */
export function usuarioDe(req: Request): UsuarioSesion {
  if (!req.usuario) throw new ErrorApi("Inicia sesión para continuar", 401);
  return req.usuario;
}
