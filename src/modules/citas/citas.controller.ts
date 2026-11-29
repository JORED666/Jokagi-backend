// Capa controller: lee la petición, la valida y responde JSON.
import type { Request, Response } from "express";
import { validarFiltros } from "../../shared/filtros.ts";
import { usuarioDe } from "../../shared/middlewares/autenticar.ts";
import * as servicio from "./citas.service.ts";

/** GET /api/citas?estilista=2&desde=2026-12-01&hasta=2026-12-07 */
export async function listar(req: Request, res: Response) {
  res.set("Cache-Control", "no-store"); // lleva datos de clientes
  res.json(await servicio.listarAgenda(validarFiltros(req.query), usuarioDe(req)));
}