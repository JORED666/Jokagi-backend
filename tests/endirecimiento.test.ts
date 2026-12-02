import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";

// Nunca cargar .env ni usar la base real. El puerto 1 no tiene nada escuchando: simula una base caída.
process.env.DATABASE_URL = "postgresql://pruebas:pruebas@127.0.0.1:1/pruebas";
process.env.JWT_SECRET = "secreto-solo-para-pruebas-de-endurecimiento-32b";
const { manejarErrores, ErrorApi, esErrorDeConexion } = await import("../src/shared/errores.ts");
const { limitarIntentos } = await import("../src/shared/middlewares/limitarIntentos.ts");
const { app } = await import("../src/app.ts");

async function levantar(aplicacion: express.Express) {
  const servidor = aplicacion.listen(0);
  await once(servidor, "listening");
  const { port } = servidor.address() as { port: number };
  test.after(() => servidor.close());
  return `http://127.0.0.1:${port}`;
}

const raiz = await levantar(app);

test("sin conexión con la base: /api/salud responde 503 con un mensaje claro y sin detalles internos", async (t) => {
  t.mock.method(console, "error", () => {}); // el servidor registra el fallo; aquí se silencia
  const r = await fetch(`${raiz}/api/salud`);
  assert.equal(r.status, 503);
  const cuerpo = await r.json();
  assert.equal(cuerpo.error, "No hay conexión con la base de datos. Inténtalo de nuevo en unos minutos.");
  assert.doesNotMatch(JSON.stringify(cuerpo), /pruebas|127\.0\.0\.1|ECONNREFUSED/); // sin usuario, host ni código
});

test("el fallo de conexión llega también por una ruta con datos (el usuario ve 503, no 500)", async (t) => {
  t.mock.method(console, "error", () => {});
  const r = await fetch(`${raiz}/api/estilistas`);
  assert.equal(r.status, 503);
});

test("reconoce los errores de conexión y no confunde un fallo del código con uno de red", () => {
  for (const e of [
    { code: "ECONNREFUSED" }, { code: "ETIMEDOUT" }, { code: "57P03" }, { code: "53300" }, { code: "08006" },
    new Error("timeout exceeded when trying to connect"), new Error("Connection terminated unexpectedly"),
  ]) assert.equal(esErrorDeConexion(e), true, JSON.stringify(e));
  for (const e of [new Error("x is not a function"), { code: "23505" }, { code: "P0001" }, null, "texto", new ErrorApi("no", 404)]) {
    assert.equal(esErrorDeConexion(e), false, String(e));
  }
});

test("un error inesperado sigue siendo 500 y un ErrorApi conserva su código", async (t) => {
  t.mock.method(console, "error", () => {});
  const mini = express();
  mini.get("/roto", () => { throw new Error("falla del código"); });
  mini.get("/falta", () => { throw new ErrorApi("No existe", 404); });
  mini.use(manejarErrores);
  const url = await levantar(mini);
  assert.equal((await fetch(`${url}/roto`)).status, 500);
  assert.equal((await fetch(`${url}/falta`)).status, 404);
});

test("el login limita los intentos fallidos (429) pero no cuenta los que salen bien", async () => {
  const mini = express();
  mini.use("/login", limitarIntentos({ maximo: 3, ventanaMinutos: 1, soloFallidas: true }));
  mini.post("/login", (req, res) => { res.status(req.query.ok ? 200 : 401).json({}); });
  const url = await levantar(mini);
  const intentar = (ok = false) => fetch(`${url}/login${ok ? "?ok=1" : ""}`, { method: "POST" });

  for (let i = 0; i < 6; i++) assert.equal((await intentar(true)).status, 200); // entrar bien no gasta intentos
  for (let i = 0; i < 3; i++) assert.equal((await intentar()).status, 401); // 3 fallos permitidos
  const bloqueado = await intentar();
  assert.equal(bloqueado.status, 429);
  assert.equal((await bloqueado.json()).error, "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.");
});

test("cabeceras de seguridad: sin X-Powered-By y con nosniff", async (t) => {
  t.mock.method(console, "error", () => {});
  const r = await fetch(`${raiz}/api/salud`);
  assert.equal(r.headers.get("x-powered-by"), null);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.match(r.headers.get("strict-transport-security") ?? "", /max-age=/);
});