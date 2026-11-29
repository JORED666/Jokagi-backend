import type { Request, Response } from "express";
import { ErrorApi } from "../../shared/errores.ts";
import { registroSchema } from "./auth.schemas.ts";
import { registrarCliente } from "./auth.service.ts";

export function crearControladorRegistro(registrar = registrarCliente) {
  return async (req: Request, res: Response) => {
    const resultado = registroSchema.safeParse(req.body);
    if (!resultado.success) {
      const errores: Record<string, string> = {};
      for (const problema of resultado.error.issues) {
        const campo = String(problema.path[0] ?? "formulario");
        errores[campo] ??= campo === "formulario" ? "Envía únicamente los campos del registro." : problema.message;
      }
      throw new ErrorApi("Revisa los datos del formulario", 400, errores);
    }

    const usuario = await registrar(resultado.data);
    res.status(201).json({ mensaje: "Tu cuenta se creó correctamente", usuario });
  };
}

export const registro = crearControladorRegistro();
