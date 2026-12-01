import { autenticar } from "../../shared/middlewares/autenticar.ts";
import { permitir } from "../../shared/middlewares/permitir.ts";
import * as controller from "./disponibilidad.controller.ts";
import { Router } from "express";
import { validarFiltros } from "../../shared/filtros.ts";
import * as repositorio from "./disponibilidad.repository.ts";

export const rutasDisponibilidad = Router();

// GET /api/disponibilidad?estilista=2&desde=2026-12-01&hasta=2026-12-07
// Pública. Cuando se agreguen POST y DELETE (estilista), conviene separar controller y service.
rutasDisponibilidad.get("/", async (req, res) => {
  res.json(await repositorio.listar(validarFiltros(req.query)));
});

// Crear y borrar bloques: solo la estilista, y solo los suyos (las reglas están en el service)
rutasDisponibilidad.post("/", autenticar, permitir("estilista"), controller.crear);
rutasDisponibilidad.delete("/:id", autenticar, permitir("estilista"), controller.borrar);
