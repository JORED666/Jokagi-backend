// Límite de intentos por IP, para frenar adivinar contraseñas y crear cuentas en masa.
import { rateLimit } from "express-rate-limit";

interface Opciones {
  maximo: number; // peticiones permitidas dentro de la ventana
  ventanaMinutos: number;
  /** true: solo cuentan las peticiones que fallan (código 400 o mayor). Ideal para el login. */
  soloFallidas?: boolean;
}

export function limitarIntentos({ maximo, ventanaMinutos, soloFallidas = false }: Opciones) {
  return rateLimit({
    windowMs: ventanaMinutos * 60_000,
    limit: maximo,
    standardHeaders: "draft-8", // avisa al cliente cuántos intentos le quedan (cabecera RateLimit)
    legacyHeaders: false,
    skipSuccessfulRequests: soloFallidas,
    // Misma forma de error que usa toda la API: { "error": "..." }
    handler: (_req, res) => {
      res.status(429).json({ error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo." });
    },
  });
}