// Capa controller: lee la petición, llama al service y responde JSON.
import type { Request, Response } from "express";
import { usuarioDe } from "../../shared/middlewares/autenticar.ts";
import { validarCrear, validarIdBloque } from "./disponibilidad.schemas.ts";
import * as servicio from "./disponibilidad.service.ts";

/** POST /api/disponibilidad  ·  body: { bloques: [{ fecha, hora_inicio, hora_fin }] } */
export async function crear(req: Request, res: Response) {
  res.status(201).json(await servicio.crearBloques(validarCrear(req.body), usuarioDe(req)));
}

/** DELETE /api/disponibilidad/:id */
export async function borrar(req: Request, res: Response) {
  res.json(await servicio.borrarBloque(validarIdBloque(req.params.id), usuarioDe(req)));
}
