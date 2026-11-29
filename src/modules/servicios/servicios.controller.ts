// Capa controller: lee la petición, llama al service y responde JSON.
import type { Request, Response } from "express";
import * as servicio from "./servicios.service.ts";
import { validarDatosServicio, validarId } from "./servicios.schemas.ts";

/** GET /api/servicios  ·  GET /api/servicios?incluirInactivos=true */
export async function listar(req: Request, res: Response) {
  const incluirInactivos = req.query.incluirInactivos === "true";
  const esAdmin = req.usuario?.rol === "administrador"; // lo llena sesionOpcional si viene token
  const servicios = await servicio.listarServicios({ incluirInactivos, esAdmin });
  res.json(servicios);
}

/** POST /api/servicios */
export async function crear(req: Request, res: Response) {
  res.status(201).json(await servicio.crearServicio(validarDatosServicio(req.body)));
}

/** PUT /api/servicios/:id */
export async function actualizar(req: Request, res: Response) {
  res.json(await servicio.actualizarServicio(validarId(String(req.params.id)), validarDatosServicio(req.body)));
}