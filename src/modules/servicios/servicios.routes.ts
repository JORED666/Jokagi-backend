// Capa routes: qué URL va a qué controller y qué rol puede entrar.
import { Router } from "express";
import { autenticar, sesionOpcional } from "../../shared/middlewares/autenticar.ts";
import { permitir } from "../../shared/middlewares/permitir.ts";
import { recibirImagen } from "../../shared/middlewares/recibirImagen.ts";
import * as controller from "./servicios.controller.ts";

export const rutasServicios = Router();

// Público: el catálogo lo ve cualquiera. Con sesión de admin, ?incluirInactivos=true trae también los inactivos.
rutasServicios.get("/", sesionOpcional, controller.listar);

// Solo el administrador crea y edita servicios
rutasServicios.post("/", autenticar, permitir("administrador"), recibirImagen, controller.crear);
rutasServicios.put("/:id", autenticar, permitir("administrador"), recibirImagen, controller.actualizar);
