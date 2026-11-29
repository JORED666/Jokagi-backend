// Capa routes: qué URL va a qué controller (y, más adelante, qué rol puede entrar).
import { Router } from "express";
import * as controller from "./servicios.controller.ts";

export const rutasServicios = Router();

rutasServicios.get("/", controller.listar); // público: el catálogo lo ve cualquiera
// TODO auth: proteger con sesión + rol administrador
rutasServicios.post("/", controller.crear);
rutasServicios.put("/:id", controller.actualizar);