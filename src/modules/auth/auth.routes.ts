import { Router } from "express";
import { login, registro } from "./auth.controller.ts";

export const rutasAuth = Router();
rutasAuth.post("/registro", registro);
rutasAuth.post("/login", login);
