import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";

// Nunca cargar .env ni consultar la base de datos real durante las pruebas.
process.env.DATABASE_URL = "postgresql://pruebas:pruebas@localhost:5432/pruebas";
process.env.JWT_SECRET = "secreto-solo-para-pruebas-de-citas-32-bytes";
const { firmarToken } = await import("../src/modules/auth/auth.token.ts");
const { rutasCitas } = await import("../src/modules/citas/citas.routes.ts");
const { manejarErrores } = await import("../src/shared/errores.ts");

const app = express();
app.use("/api/citas", rutasCitas);
app.use(manejarErrores);
const servidor = app.listen(0);
await once(servidor, "listening");
const { port } = servidor.address() as { port: number };
test.after(() => servidor.close());

async function estado(ruta: string, token?: string) {
  const r = await fetch(`http://localhost:${port}${ruta}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return r.status;
}

test("GET /api/citas/mias: sin sesión 401; estilista y admin 403 (sin llegar a la base de datos)", async () => {
  assert.equal(await estado("/api/citas/mias"), 401);
  assert.equal(await estado("/api/citas/mias", await firmarToken({ id_usuario: 2, rol: "estilista" })), 403);
  assert.equal(await estado("/api/citas/mias", await firmarToken({ id_usuario: 1, rol: "administrador" })), 403);
});

test("GET /api/citas (agenda): sin sesión 401 y cliente 403", async () => {
  assert.equal(await estado("/api/citas"), 401);
  assert.equal(await estado("/api/citas", await firmarToken({ id_usuario: 4, rol: "cliente" })), 403);
});
