// Capa routes: qué URL va a qué controller.
import { Router } from "express";
import * as controller from "./estilistas.controller.ts";

export const rutasEstilistas = Router();

rutasEstilistas.get("/", controller.listar); // público: el cliente elige con quién agendar
