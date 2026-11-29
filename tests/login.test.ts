import assert from "node:assert/strict";
import { once } from "node:events";
import { test, mock } from "node:test";
import { spawnSync } from "node:child_process";
import express from "express";
import { hash } from "bcryptjs";
import { jwtVerify } from "jose";

// Nunca cargar .env ni consultar las cuentas reales durante las pruebas.
process.env.DATABASE_URL = "postgresql://pruebas:pruebas@localhost:5432/pruebas";
process.env.JWT_SECRET = "secreto-solo-para-pruebas-de-login-32-bytes";
const { loginSchema } = await import("../src/modules/auth/auth.schemas.ts");
const { crearInicioSesion } = await import("../src/modules/auth/auth.service.ts");
const { firmarToken } = await import("../src/modules/auth/auth.token.ts");
const { buscarUsuarioPorCorreo } = await import("../src/modules/auth/auth.repository.ts");
const { rutasAuth } = await import("../src/modules/auth/auth.routes.ts");
const { db } = await import("../src/shared/db.ts");
const { manejarErrores, ErrorApi } = await import("../src/shared/errores.ts");

const password = "MiClave123";
const passwordHash = await hash(password, 12);
const cuenta = {
  id_usuario: 7, nombre: "Mariana Ruiz", correo: "mariana@correo.com", telefono: "5549201834",
  rol: "cliente" as const, especialidad: null, password_hash: passwordHash,
};
const clave = new TextEncoder().encode(process.env.JWT_SECRET);
const opcionesJWT = { algorithms: ["HS256"], issuer: "jokagi-backend", audience: "jokagi-frontend" };

test("login valida correo y contraseña sin aplicar las reglas del registro", () => {
  assert.deepEqual(loginSchema.parse({ correo: "  MARIANA@correo.com  ", password: " a " }), {
    correo: cuenta.correo, password: " a ",
  });
  for (const entrada of [
    null, {}, { correo: "mal", password }, { correo: cuenta.correo, password: "" },
    { correo: "a".repeat(141) + "@correo.com", password },
    { correo: cuenta.correo, password: "á".repeat(37) },
    { correo: cuenta.correo, password, rol: "administrador" },
  ]) assert.equal(loginSchema.safeParse(entrada).success, false);
});

test("login admite los tres roles y solo devuelve datos públicos", async () => {
  for (const rol of ["cliente", "estilista", "administrador"] as const) {
    let firmas = 0;
    const iniciar = crearInicioSesion({
      buscarUsuarioPorCorreo: async (correo) => {
        assert.equal(correo, cuenta.correo);
        return { ...cuenta, rol };
      },
      firmarToken: async (identidad) => {
        firmas++;
        assert.equal(identidad.id_usuario, cuenta.id_usuario);
        assert.equal(identidad.rol, rol);
        assert.equal("password_hash" in identidad, false);
        return "token-prueba";
      },
    });
    const resultado = await iniciar({ correo: cuenta.correo, password });
    assert.equal(resultado.token, "token-prueba");
    assert.equal(resultado.usuario.rol, rol);
    assert.equal("password_hash" in resultado.usuario, false);
    assert.equal("password" in resultado.usuario, false);
    assert.equal(firmas, 1);
  }
});

test("correo inexistente y contraseña incorrecta dan el mismo 401 sin firmar tokens", async () => {
  for (const usuario of [null, cuenta]) {
    const iniciar = crearInicioSesion({
      buscarUsuarioPorCorreo: async () => usuario,
      firmarToken: async () => { assert.fail("No debe firmar con credenciales inválidas"); },
    });
    await assert.rejects(iniciar({ correo: cuenta.correo, password: "incorrecta" }), (error: unknown) =>
      error instanceof ErrorApi && error.status === 401 && error.message === "Correo o contraseña incorrectos");
  }
});

test("JWT tiene firma válida, identidad y vencimiento de dos horas; rechaza otra clave y expiración", async () => {
  const token = await firmarToken(cuenta);
  const { payload, protectedHeader } = await jwtVerify(token, clave, opcionesJWT);
  assert.equal(protectedHeader.alg, "HS256");
  assert.equal(payload.sub, String(cuenta.id_usuario));
  assert.equal(payload.rol, cuenta.rol);
  assert.equal(payload.exp! - payload.iat!, 7200);
  assert.deepEqual(Object.keys(payload).sort(), ["aud", "exp", "iat", "iss", "rol", "sub"]);
  await assert.rejects(jwtVerify(token, new TextEncoder().encode("otra-clave-de-pruebas-totalmente-distinta"), opcionesJWT));
  await assert.rejects(jwtVerify(token, clave, { ...opcionesJWT, currentDate: new Date((payload.exp! + 1) * 1000) }));
});

test("repository usa parámetros y no elige entre cuentas con correos ambiguos", async () => {
  const consulta = mock.method(db, "query", async (sql: string, valores: unknown[]) => {
    assert.match(sql, /JOIN rol/);
    assert.match(sql, /WHERE lower\(u.correo\) = \$1/);
    assert.deepEqual(valores, ["correo'@prueba.com"]);
    assert.equal(sql.includes("correo'@prueba.com"), false);
    return { rows: [cuenta, { ...cuenta, id_usuario: 8 }] };
  });
  try { assert.equal(await buscarUsuarioPorCorreo("correo'@prueba.com"), null); }
  finally { consulta.mock.restore(); }
});

test("HTTP del router real: 200 con JWT, 400 por datos inválidos y 401 por credenciales", async () => {
  const consulta = mock.method(db, "query", async (_sql: string, valores: unknown[]) => ({
    rows: valores[0] === cuenta.correo ? [cuenta] : [],
  }));
  const app = express();
  app.use(express.json());
  app.use("/api/auth", rutasAuth);
  app.use(manejarErrores);
  const servidor = app.listen(0, "127.0.0.1");
  try {
    await once(servidor, "listening");
    const direccion = servidor.address();
    assert.ok(direccion && typeof direccion !== "string");
    const enviar = (cuerpo: unknown) => fetch(`http://127.0.0.1:${direccion.port}/api/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo),
    });
    const invalida = await enviar({ correo: "mal", password });
    assert.equal(invalida.status, 400);
    assert.ok((await invalida.json()).errores.correo);
    assert.equal(consulta.mock.callCount(), 0);
    const correcta = await enviar({ correo: " MARIANA@correo.com ", password });
    assert.equal(correcta.status, 200);
    assert.equal(correcta.headers.get("cache-control"), "no-store");
    const cuerpo = await correcta.json();
    assert.equal(cuerpo.usuario.id_usuario, cuenta.id_usuario);
    assert.equal("password_hash" in cuerpo.usuario, false);
    assert.equal("password" in cuerpo.usuario, false);
    assert.equal((await jwtVerify(cuerpo.token, clave, opcionesJWT)).payload.sub, "7");
    for (const entrada of [
      { correo: cuenta.correo, password: "incorrecta" },
      { correo: "inexistente@correo.com", password },
    ]) {
      const respuesta = await enviar(entrada);
      assert.equal(respuesta.status, 401);
      assert.deepEqual(await respuesta.json(), { error: "Correo o contraseña incorrectos" });
    }
  } finally {
    consulta.mock.restore();
    await new Promise<void>((resolver, rechazar) => servidor.close((error) => error ? rechazar(error) : resolver()));
  }
});

test("configuración rechaza JWT_SECRET vacío o demasiado corto sin revelar su valor", () => {
  for (const secreto of ["", "corto", " ".repeat(32)]) {
    const resultado = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", "await import('./src/shared/config.ts')"], {
      env: { ...process.env, JWT_SECRET: secreto }, encoding: "utf8",
    });
    assert.notEqual(resultado.status, 0);
    assert.match(resultado.stderr, /JWT_SECRET/);
    if (secreto.trim()) assert.equal(resultado.stderr.includes(`\"${secreto}\"`), false);
  }
});
