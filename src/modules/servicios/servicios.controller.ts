// Capa controller: lee la petición, llama al service y responde JSON.
import type { Request, Response } from "express";
import * as servicio from "./servicios.service.ts";

/** GET /api/servicios  ·  GET /api/servicios?incluirInactivos=true */
export async function listar(req: Request, res: Response) {
  const incluirInactivos = req.query.incluirInactivos === "true";
  const servicios = await servicio.listarServicios({ incluirInactivos });
  res.json(servicios);
}
