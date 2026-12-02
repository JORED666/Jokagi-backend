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

// Códigos con los que pg y Postgres avisan que no hay conexión con la base de datos:
// red caída o rechazada, servidor apagándose o reiniciando y demasiadas conexiones abiertas.
const CODIGOS_SIN_CONEXION = new Set([
  "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "EPIPE",
  "57P01", "57P02", "57P03", // la base de datos se apaga, se reinicia o aún no acepta conexiones
  "53300", // too_many_connections
]);

/** true si el error significa "no se pudo hablar con la base de datos" (y no un fallo del código). */
export function esErrorDeConexion(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const { code, message } = err as { code?: unknown; message?: unknown };
  if (typeof code === "string" && (CODIGOS_SIN_CONEXION.has(code) || code.startsWith("08"))) return true; // clase 08 = error de conexión
  // El pool de pg no siempre pone código: el límite de espera y los cortes llegan solo como mensaje
  return typeof message === "string" &&
    /timeout exceeded when trying to connect|connection terminated|client has encountered a connection error/i.test(message);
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
  // Sin conexión con la base de datos: 503 ("servicio no disponible"), no 500. Se registra el
  // código, nunca la cadena de conexión, y al cliente no se le dan detalles internos.
  if (esErrorDeConexion(err)) {
    console.error("Sin conexión con la base de datos:", (err as { code?: string }).code ?? (err as Error).message);
    res.status(503).json({ error: "No hay conexión con la base de datos. Inténtalo de nuevo en unos minutos." });
    return;
  }
  // Error inesperado: se registra en la consola y al cliente no se le dan detalles
  console.error(err);
  res.status(500).json({ error: "Ocurrió un error en el servidor" });
}