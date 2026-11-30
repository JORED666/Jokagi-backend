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
app.use(express.json());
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

async function agendar(body: unknown, token?: string) {
  const r = await fetch(`http://localhost:${port}/api/citas`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: r.status, cuerpo: await r.json() };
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

test("POST /api/citas: sin sesión 401 y estilista 403", async () => {
  assert.equal((await agendar({ id_disponibilidad: 1, servicios: [1] })).status, 401);
  const estilista = await firmarToken({ id_usuario: 2, rol: "estilista" });
  assert.equal((await agendar({ id_disponibilidad: 1, servicios: [1] }, estilista)).status, 403);
});

test("POST /api/citas: datos inválidos dan 400 con errores por campo (sin llegar a la base de datos)", async () => {
  const cliente = await firmarToken({ id_usuario: 4, rol: "cliente" });
  for (const body of [
    {},
    { id_disponibilidad: "1", servicios: [1] },
    { id_disponibilidad: 1, servicios: [] },
    { id_disponibilidad: 1, servicios: [1, 1] },
    { id_disponibilidad: 1, servicios: [1], estado: "confirmada" },
  ]) {
    const r = await agendar(body, cliente);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.cuerpo.error, "Revisa los datos de la cita");
  }
});

async function cambiar(id: string, body: unknown, token?: string) {
  const r = await fetch(`http://localhost:${port}/api/citas/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: r.status, cuerpo: await r.json() };
}

test("PATCH /api/citas/:id: sin sesión 401; id o estado inválidos 404/400 (sin llegar a la base de datos)", async () => {
  assert.equal((await cambiar("1", { estado: "cancelada" })).status, 401);
  const cliente = await firmarToken({ id_usuario: 4, rol: "cliente" });
  assert.equal((await cambiar("abc", { estado: "cancelada" }, cliente)).status, 404);
  assert.equal((await cambiar("0", { estado: "cancelada" }, cliente)).status, 404);
  for (const body of [{}, { estado: "pendiente" }, { estado: "cancelada", extra: 1 }]) {
    const r = await cambiar("1", body, cliente);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.cuerpo.errores.estado, "Usa confirmada, completada o cancelada.");
  }
});
