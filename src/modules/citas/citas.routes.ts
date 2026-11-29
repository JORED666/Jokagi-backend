import { Router } from "express";
import { autenticar } from "../../shared/middlewares/autenticar.ts";
import { permitir } from "../../shared/middlewares/permitir.ts";
import * as controller from "./citas.controller.ts";

export const rutasCitas = Router();

rutasCitas.get("/", autenticar, permitir("administrador", "estilista"), controller.listar);