import { Router } from "express";
import { registro } from "./auth.controller.ts";

export const rutasAuth = Router();
rutasAuth.post("/registro", registro);
