// Middleware "permitir": deja pasar solo a los roles indicados.
// Siempre va DESPUÉS de autenticar:  router.use(autenticar, permitir("administrador"))
import type { NextFunction, Request, Response } from "express";
import type { Rol } from "../../modules/auth/auth.repository.ts";
import { ErrorApi } from "../errores.ts";

export function permitir(...roles: Rol[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.usuario) throw new ErrorApi("Inicia sesión para continuar", 401);
    if (!roles.includes(req.usuario.rol)) {
      throw new ErrorApi("No tienes permiso para realizar esta acción", 403);
    }
    next();
  };
}
