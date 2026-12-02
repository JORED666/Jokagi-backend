// Conexión a PostgreSQL (Supabase). Solo los repositories usan este archivo.
import pg from "pg";
import { config } from "./config.ts";

// Postgres manda fechas y números en formatos que no son los que espera el front:
// - DATE ("2026-12-03"): pg lo convierte a Date de JavaScript y puede moverse un día
//   por la zona horaria. Se deja como texto, igual que en el front.
pg.types.setTypeParser(pg.types.builtins.DATE, (valor) => valor);
// - NUMERIC (precio 550.00): pg lo manda como texto "550.00". Se convierte a número.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (valor) => Number(valor));

const esLocal = /localhost|127\.0\.0\.1/.test(config.databaseUrl);

export const db = new pg.Pool({
  connectionString: config.databaseUrl,
  // Supabase exige conexión cifrada (SSL); una BD en tu compu, no
  ssl: esLocal ? false : { rejectUnauthorized: false },
  max: 5, // conexiones abiertas al mismo tiempo (el plan gratis de Supabase tiene pocas)
  // Sin esto, si la base no responde la petición se queda esperando para siempre.
  // Con el límite falla en 5 segundos y el manejador de errores responde 503.
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30_000,
});

// Si Supabase corta una conexión que estaba sin usar, el pool avisa con este evento.
// Sin un "oyente", Node cierra todo el servidor por un error que el pool ya sabe reponer.
db.on("error", (error) => {
  console.error("Se perdió una conexión inactiva con la base de datos:", error.message);
});

// La zona horaria (America/Mexico_City) ya está configurada en la base de datos
// (migración de seguridad y zona horaria).