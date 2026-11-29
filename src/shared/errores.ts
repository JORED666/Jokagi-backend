// Manejo de errores de toda la API.
// El front (shared/api/cliente.ts) espera SIEMPRE esta forma cuando algo falla:
//   { "error": "mensaje para mostrar", "errores": { "campo": "mensaje" } }
import type { NextFunction, Request, Response } from "express";

/** Error "esperado" de la API: lo lanzan los services con su código HTTP. */
export class ErrorApi extends Error {
  status: number;
  errores?: Record<string, string>;

  constructor(mensaje: string, status = 400, errores?: Record<string, string>) {
    super(mensaje);
    this.status = status;
    this.errores = errores;
  }
}

/** Respuesta para rutas que no existen (404). */
export function rutaNoEncontrada(req: Request, res: Response) {
  res.status(404).json({ error: `No existe la ruta ${req.method} ${req.originalUrl}` });
}

/** Último middleware: convierte cualquier error en la respuesta JSON que espera el front. */
export function manejarErrores(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // No registrar el cuerpo de un JSON inválido: puede contener contraseñas.
  if (err instanceof SyntaxError && "type" in err && err.type === "entity.parse.failed") {
    res.status(400).json({ error: "El cuerpo de la solicitud debe ser JSON válido" });
    return;
  }
  if (err instanceof ErrorApi) {
    res.status(err.status).json({ error: err.message, errores: err.errores });
    return;
  }
  // Error inesperado: se registra en la consola y al cliente no se le dan detalles
  console.error(err);
  res.status(500).json({ error: "Ocurrió un error en el servidor" });
}
