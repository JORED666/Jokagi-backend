// Arma la aplicación de Express: configuración general y rutas.
import cors from "cors";
import express from "express";

export const app = express();
app.use(cors()); // deja que el front (localhost:3000) le hable a la API
app.use(express.json()); // convierte el cuerpo de las peticiones JSON en objetos

// Ruta de prueba: sirve para saber si la API está viva
app.get("/api/salud", (_req, res) => {
  res.json({ ok: true, mensaje: "API de JOKAGI funcionando" });
});
