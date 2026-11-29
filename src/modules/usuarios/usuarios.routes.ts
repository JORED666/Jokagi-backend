// Capa routes: qué URL va a qué controller.
import { Router } from "express";
import * as controller from "./usuarios.controller.ts";

export const rutasUsuarios = Router();

// TODO auth: todas estas rutas son solo para el administrador (sesión + rol)
rutasUsuarios.get("/", controller.listar);
rutasUsuarios.post("/", controller.crear);
rutasUsuarios.put("/:id", controller.actualizar);