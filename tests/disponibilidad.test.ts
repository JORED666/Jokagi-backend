import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";

// Nunca cargar .env ni consultar la base de datos real durante las pruebas.
process.env.DATABASE_URL = "postgresql://pruebas:pruebas@localhost:5432/pruebas";
process.env.JWT_SECRET = "secreto-solo-para-pruebas-de-disponibilidad-32b";
const { firmarToken } = await import("../src/modules/auth/auth.token.ts");
const { rutasDisponibilidad } = await import("../src/modules/disponibilidad/disponibilidad.routes.ts");
const { manejarErrores } = await import("../src/shared/errores.ts");

const app = express();
app.use(express.json());
app.use("/api/disponibilidad", rutasDisponibilidad);
app.use(manejarErrores);
const servidor = app.listen(0);
await once(servidor, "listening");
const { port } = servidor.address() as { port: number };
test.after(() => servidor.close());

async function pedir(metodo: string, ruta: string, body?: unknown, token?: string) {
  const r = await fetch(`http://localhost:${port}/api/disponibilidad${ruta}`, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, cuerpo: await r.json() };
}

const bloqueValido = { fecha: "2099-01-05", hora_inicio: "09:00", hora_fin: "10:00" };

test("POST y DELETE: sin sesión 401; cliente y admin 403 (solo la estilista escribe)", async () => {
  assert.equal((await pedir("POST", "", { bloques: [bloqueValido] })).status, 401);
  assert.equal((await pedir("DELETE", "/1")).status, 401);
  for (const rol of ["cliente", "administrador"] as const) {
    const token = await firmarToken({ id_usuario: 1, rol });
    assert.equal((await pedir("POST", "", { bloques: [bloqueValido] }, token)).status, 403, `POST como ${rol}`);
    assert.equal((await pedir("DELETE", "/1", undefined, token)).status, 403, `DELETE como ${rol}`);
  }
});

test("POST: datos inválidos dan 400 y fechas pasadas también (sin llegar a la base de datos)", async () => {
  const estilista = await firmarToken({ id_usuario: 2, rol: "estilista" });
  for (const body of [
    {},
    { bloques: [] },
    { bloques: [{ ...bloqueValido, fecha: "2026-13-45" }] },
    { bloques: [{ ...bloqueValido, hora_inicio: "11:00", hora_fin: "10:00" }] },
    { bloques: [{ ...bloqueValido, id_estilista: 3 }] },
    { bloques: [bloqueValido], id_estilista: 3 },
  ]) {
    const r = await pedir("POST", "", body, estilista);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.cuerpo.error, "Revisa los horarios");
  }
  const pasado = await pedir("POST", "", { bloques: [{ ...bloqueValido, fecha: "2000-01-01" }] }, estilista);
  assert.equal(pasado.status, 400);
});

test("DELETE: un id que no es número responde 404", async () => {
  const estilista = await firmarToken({ id_usuario: 2, rol: "estilista" });
  assert.equal((await pedir("DELETE", "/abc", undefined, estilista)).status, 404);
  assert.equal((await pedir("DELETE", "/0", undefined, estilista)).status, 404);
});
