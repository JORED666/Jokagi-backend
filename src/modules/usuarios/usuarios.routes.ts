// Capa routes: qué URL va a qué controller.
import { Router } from "express";
import { autenticar } from "../../shared/middlewares/autenticar.ts";
import { permitir } from "../../shared/middlewares/permitir.ts";
import * as controller from "./usuarios.controller.ts";

export const rutasUsuarios = Router();

// Todas las rutas de usuarios son solo para el administrador
rutasUsuarios.use(autenticar, permitir("administrador"));

rutasUsuarios.get("/", controller.listar);
rutasUsuarios.post("/", controller.crear);
rutasUsuarios.put("/:id", controller.actualizar);
