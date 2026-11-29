import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { SignJWT } from "jose";

// Nunca cargar .env ni consultar la base de datos real durante las pruebas.
process.env.DATABASE_URL = "postgresql://pruebas:pruebas@localhost:5432/pruebas";
process.env.JWT_SECRET = "secreto-solo-para-pruebas-de-middlewares-32b";
const { firmarToken } = await import("../src/modules/auth/auth.token.ts");
const { autenticar, sesionOpcional } = await import("../src/shared/middlewares/autenticar.ts");
const { permitir } = await import("../src/shared/middlewares/permitir.ts");
const { manejarErrores } = await import("../src/shared/errores.ts");
const { rutasUsuarios } = await import("../src/modules/usuarios/usuarios.routes.ts");
const { rutasServicios } = await import("../src/modules/servicios/servicios.routes.ts");

// Mini servidor con una ruta privada para el admin, una pública con sesión opcional y las rutas reales
const app = express();
app.use(express.json());
app.get("/privada", autenticar, permitir("administrador"), (req, res) => { res.json(req.usuario); });
app.get("/opcional", sesionOpcional, (req, res) => { res.json({ usuario: req.usuario ?? null }); });
app.use("/api/usuarios", rutasUsuarios);
app.use("/api/servicios", rutasServicios);
app.use(manejarErrores);

const servidor = app.listen(0);
await once(servidor, "listening");
const { port } = servidor.address() as { port: number };
test.after(() => servidor.close());

async function pedir(ruta: string, token?: string, metodo = "GET") {
  const respuesta = await fetch(`http://localhost:${port}${ruta}`, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: metodo === "GET" ? undefined : "{}",
  });
  return { status: respuesta.status, cuerpo: await respuesta.json() };
}

const tokenAdmin = await firmarToken({ id_usuario: 1, rol: "administrador" });
const tokenCliente = await firmarToken({ id_usuario: 4, rol: "cliente" });

test("sin token responde 401", async () => {
  const r = await pedir("/privada");
  assert.equal(r.status, 401);
  assert.equal(r.cuerpo.error, "Inicia sesión para continuar");
});

test("token falso, de otra clave o vencido responde 401", async () => {
  assert.equal((await pedir("/privada", "no-es-un-token")).status, 401);

  const otraClave = await new SignJWT({ rol: "administrador" })
    .setProtectedHeader({ alg: "HS256" }).setSubject("1").setIssuer("jokagi-backend").setAudience("jokagi-frontend")
    .setExpirationTime("2h").sign(new TextEncoder().encode("otra-clave-que-no-es-la-del-servidor-32b"));
  assert.equal((await pedir("/privada", otraClave)).status, 401);

  const vencido = await new SignJWT({ rol: "administrador" })
    .setProtectedHeader({ alg: "HS256" }).setSubject("1").setIssuer("jokagi-backend").setAudience("jokagi-frontend")
    .setIssuedAt(Math.floor(Date.now() / 1000) - 7200).setExpirationTime(Math.floor(Date.now() / 1000) - 60)
    .sign(new TextEncoder().encode(process.env.JWT_SECRET));
  const r = await pedir("/privada", vencido);
  assert.equal(r.status, 401);
  assert.match(r.cuerpo.error, /expiró/);
});

test("rol sin permiso responde 403 y el admin pasa con su identidad", async () => {
  assert.equal((await pedir("/privada", tokenCliente)).status, 403);
  const r = await pedir("/privada", tokenAdmin);
  assert.equal(r.status, 200);
  assert.deepEqual(r.cuerpo, { id_usuario: 1, rol: "administrador" });
});

test("sesión opcional: sin token sigue como visitante; con token malo responde 401", async () => {
  assert.deepEqual((await pedir("/opcional")).cuerpo, { usuario: null });
  assert.deepEqual((await pedir("/opcional", tokenCliente)).cuerpo, { usuario: { id_usuario: 4, rol: "cliente" } });
  assert.equal((await pedir("/opcional", "basura")).status, 401);
});

test("rutas reales del admin: sin sesión 401 y con cliente 403 (sin llegar a la base de datos)", async () => {
  for (const [ruta, metodo] of [["/api/usuarios", "GET"], ["/api/usuarios", "POST"], ["/api/usuarios/1", "PUT"],
    ["/api/servicios", "POST"], ["/api/servicios/1", "PUT"]] as const) {
    assert.equal((await pedir(ruta, undefined, metodo)).status, 401, `${metodo} ${ruta} sin token`);
    assert.equal((await pedir(ruta, tokenCliente, metodo)).status, 403, `${metodo} ${ruta} como cliente`);
  }
});
