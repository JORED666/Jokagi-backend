// Capa controller: lee la petición, la valida y responde JSON.
import type { Request, Response } from "express";
import { validarFiltros } from "../../shared/filtros.ts";
import { usuarioDe } from "../../shared/middlewares/autenticar.ts";
import { validarAgendar } from "./citas.schemas.ts";
import * as servicio from "./citas.service.ts";

/** GET /api/citas?estilista=2&desde=2026-12-01&hasta=2026-12-07 */
export async function listar(req: Request, res: Response) {
  res.set("Cache-Control", "no-store"); // lleva datos de clientes
  res.json(await servicio.listarAgenda(validarFiltros(req.query), usuarioDe(req)));
}
/** GET /api/citas/mias */
export async function misCitas(req: Request, res: Response) {
  res.set("Cache-Control", "no-store"); // datos personales
  res.json(await servicio.listarMisCitas(usuarioDe(req)));
}

/** POST /api/citas  ·  body: { id_disponibilidad, servicios: [ids], id_usuario? } */
export async function agendar(req: Request, res: Response) {
  const idCita = await servicio.agendarCita(validarAgendar(req.body), usuarioDe(req));
  res.status(201).json({ mensaje: "Tu cita quedó agendada", id_cita: idCita });
}
