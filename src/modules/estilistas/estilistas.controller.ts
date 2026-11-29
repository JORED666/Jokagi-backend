// Capa controller: lee la petición, llama al service y responde JSON.
import type { Request, Response } from "express";
import * as servicio from "./estilistas.service.ts";

/** GET /api/estilistas */
export async function listar(_req: Request, res: Response) {
  res.json(await servicio.listarEstilistas());
}
