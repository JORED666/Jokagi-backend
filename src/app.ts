// Arma la aplicación de Express: configuración general, rutas y errores.
import cors from "cors";
import express from "express";
import { rutasAuth } from "./modules/auth/auth.routes.ts";
import { rutasEstilistas } from "./modules/estilistas/estilistas.routes.ts";
import { config } from "./shared/config.ts";
import { db } from "./shared/db.ts";
import { rutasServicios } from "./modules/servicios/servicios.routes.ts";
import { manejarErrores, rutaNoEncontrada } from "./shared/errores.ts";
import { rutasUsuarios } from "./modules/usuarios/usuarios.routes.ts";
import { rutasCitas } from "./modules/citas/citas.routes.ts";
import { rutasDisponibilidad } from "./modules/disponibilidad/disponibilidad.routes.ts";

export const app = express();
app.use(cors({ origin: config.corsOrigin })); // solo el front puede usar la API desde el navegador
app.use(express.json()); // convierte el cuerpo de las peticiones JSON en objetos

app.use("/api/usuarios", rutasUsuarios);

// Ruta de prueba: dice si la API está viva y si se conecta a la base de datos
app.get("/api/salud", async (_req, res) => {
  const { rows } = await db.query(
    "SELECT current_setting('TimeZone') AS zona_horaria, to_char(NOW(), 'YYYY-MM-DD HH24:MI') AS hora_bd, (SELECT COUNT(*)::int FROM servicio) AS servicios",
  );
  res.json({ ok: true, mensaje: "API de JOKAGI funcionando", baseDeDatos: rows[0] });
});


// Rutas de cada módulo
app.use("/api/auth", rutasAuth);
app.use("/api/servicios", rutasServicios);
app.use("/api/estilistas", rutasEstilistas);
app.use("/api/disponibilidad", rutasDisponibilidad);
app.use("/api/citas", rutasCitas);

// Siempre al final: primero el 404 y después el manejador de errores
app.use(rutaNoEncontrada);
app.use(manejarErrores);
