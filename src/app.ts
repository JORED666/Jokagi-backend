// Arma la aplicación de Express: configuración general, rutas y errores.
import cors from "cors";
import express from "express";
import { manejarErrores, rutaNoEncontrada } from "./shared/errores.ts";

export const app = express();
app.use(cors()); // deja que el front (localhost:3000) le hable a la API
app.use(express.json()); // convierte el cuerpo de las peticiones JSON en objetos

// Ruta de prueba: sirve para saber si la API está viva
app.get("/api/salud", (_req, res) => {
  res.json({ ok: true, mensaje: "API de JOKAGI funcionando" });
});

// Aquí se registran las rutas de cada módulo, por ejemplo:
// app.use("/api/servicios", rutasServicios);

// Siempre al final: primero el 404 y después el manejador de errores
app.use(rutaNoEncontrada);
app.use(manejarErrores);
