// Capa controller: lee la petición, valida el body y responde JSON.
import type { Request, Response } from "express";
import { ErrorApi } from "../../shared/errores.ts";
import * as servicio from "./usuarios.service.ts";
import { crearUsuarioSchema, editarUsuarioSchema, erroresPorCampo, validarId } from "./usuarios.schemas.ts";

function idDeLaUrl(req: Request): number {
  try {
    return validarId(String(req.params.id));
  } catch {
    throw new ErrorApi("Id de usuario inválido", 400);
  }
}

/** GET /api/usuarios */
export async function listar(_req: Request, res: Response) {
  res.json(await servicio.listarUsuarios());
}

/** POST /api/usuarios */
export async function crear(req: Request, res: Response) {
  const resultado = crearUsuarioSchema.safeParse(req.body);
  if (!resultado.success) throw new ErrorApi("Revisa los datos del usuario", 400, erroresPorCampo(resultado.error));
  res.status(201).json(await servicio.crearUsuario(resultado.data));
}

/** PUT /api/usuarios/:id */
export async function actualizar(req: Request, res: Response) {
  const id = idDeLaUrl(req);
  const resultado = editarUsuarioSchema.safeParse(req.body);
  if (!resultado.success) throw new ErrorApi("Revisa los datos del usuario", 400, erroresPorCampo(resultado.error));
  res.json(await servicio.actualizarUsuario(id, resultado.data));
}