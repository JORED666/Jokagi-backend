// Arma la aplicación de Express: configuración general, rutas y errores.
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { rutasAuth } from "./modules/auth/auth.routes.ts";
import { rutasEstilistas } from "./modules/estilistas/estilistas.routes.ts";
import { config } from "./shared/config.ts";
import { db } from "./shared/db.ts";
import { rutasServicios } from "./modules/servicios/servicios.routes.ts";
import { manejarErrores, rutaNoEncontrada } from "./shared/errores.ts";
import { limitarIntentos } from "./shared/middlewares/limitarIntentos.ts";
import { rutasUsuarios } from "./modules/usuarios/usuarios.routes.ts";
import { rutasCitas } from "./modules/citas/citas.routes.ts";
import { rutasDisponibilidad } from "./modules/disponibilidad/disponibilidad.routes.ts";

export const app = express();
// Detrás del proxy de un hosting (Railway, Render...) la IP real viene en una cabecera; sin esto el límite de
// intentos vería a todos los usuarios como una sola IP. Solo se activa con CONFIAR_PROXY=true en el servidor.
if (process.env.CONFIAR_PROXY === "true") app.set("trust proxy", 1);
// Cabeceras de seguridad (nosniff, HSTS, sin "X-Powered-By"...). "cross-origin" porque el front vive en otro dominio.
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: config.corsOrigin })); // solo el front puede usar la API desde el navegador
app.use(express.json()); // convierte el cuerpo de las peticiones JSON en objetos

app.use("/api/usuarios", rutasUsuarios);

// Ruta de prueba: dice si la API está viva y si puede hablar con la base de datos.
// No devuelve datos de la base: es pública. Si no hay conexión, el manejador de errores responde 503.
app.get("/api/salud", async (_req, res) => {
  await db.query("SELECT 1");
  res.json({ ok: true, mensaje: "API de JOKAGI funcionando" });
});

// Límite de intentos por IP: en el login solo cuentan los fallidos, así no estorba a quien entra bien
app.use("/api/auth/login", limitarIntentos({ maximo: 10, ventanaMinutos: 15, soloFallidas: true }));
app.use("/api/auth/registro", limitarIntentos({ maximo: 10, ventanaMinutos: 60 }));

// Rutas de cada módulo
app.use("/api/auth", rutasAuth);
app.use("/api/servicios", rutasServicios);
app.use("/api/estilistas", rutasEstilistas);
app.use("/api/disponibilidad", rutasDisponibilidad);
app.use("/api/citas", rutasCitas);

// Siempre al final: primero el 404 y después el manejador de errores
app.use(rutaNoEncontrada);
app.use(manejarErrores);