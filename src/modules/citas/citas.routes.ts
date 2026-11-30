import { Router } from "express";
import { autenticar } from "../../shared/middlewares/autenticar.ts";
import { permitir } from "../../shared/middlewares/permitir.ts";
import * as controller from "./citas.controller.ts";

export const rutasCitas = Router();

// Agenda: el admin ve todas; la estilista solo la suya
rutasCitas.get("/", autenticar, permitir("administrador", "estilista"), controller.listar);

// Mis citas: solo el cliente, y solo las suyas
rutasCitas.get("/mias", autenticar, permitir("cliente"), controller.misCitas);

// Agendar: el cliente para sí mismo; el admin a nombre de un cliente
rutasCitas.post("/", autenticar, permitir("cliente", "administrador"), controller.agendar);

// Cambiar estado: cliente cancela; estilista confirma y completa; admin todo (las reglas están en el service)
rutasCitas.patch("/:id", autenticar, permitir("cliente", "estilista", "administrador"), controller.cambiarEstado);
