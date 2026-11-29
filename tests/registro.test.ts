import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { compare } from "bcryptjs";

// Las pruebas no cargan .env ni se conectan a la base de datos del equipo.
process.env.DATABASE_URL = "postgresql://pruebas:pruebas@localhost:5432/pruebas";
process.env.JWT_SECRET = "secreto-solo-para-pruebas-de-registro-32-bytes";
const { registroSchema } = await import("../src/modules/auth/auth.schemas.ts");
const { crearRegistroCliente } = await import("../src/modules/auth/auth.service.ts");
const { crearControladorRegistro } = await import("../src/modules/auth/auth.controller.ts");
const { manejarErrores, ErrorApi } = await import("../src/shared/errores.ts");

const datos = {
  nombre: "  Mariana Ruiz  ", correo: "  Mariana@Correo.com  ", telefono: "5549201834",
  password: "MiClave123", confirmar: "MiClave123",
};
const cliente = { id_usuario: 7, nombre: "Mariana Ruiz", correo: "mariana@correo.com", telefono: "5549201834", rol: "cliente" as const };

test("normaliza el nombre y correo sin alterar la contraseña", () => {
  const resultado = registroSchema.parse(datos);
  assert.equal(resultado.nombre, cliente.nombre);
  assert.equal(resultado.correo, cliente.correo);
  assert.equal(resultado.password, datos.password);
});

test("rechaza campos inválidos, contraseñas distintas y roles enviados por el cliente", () => {
  for (const cambio of [
    { nombre: " " }, { correo: "invalido" }, { correo: "a".repeat(141) + "@correo.com" },
    { telefono: "123" }, { password: "abcdefgh", confirmar: "abcdefgh" },
    { password: "12345678", confirmar: "12345678" }, { confirmar: "otra" },
    { password: "á".repeat(36) + "1", confirmar: "á".repeat(36) + "1" },
    { rol: "administrador" }, { id_rol: 3 },
  ]) assert.equal(registroSchema.safeParse({ ...datos, ...cambio }).success, false);
  assert.equal(registroSchema.safeParse(null).success, false);
});

test("guarda un hash verificable y únicamente los datos permitidos", async () => {
  let inserciones = 0;
  const registrar = crearRegistroCliente({
    existeCorreo: async () => false,
    insertarCliente: async (nuevo) => {
      inserciones++;
      assert.equal(nuevo.correo, cliente.correo);
      assert.notEqual(nuevo.password_hash, datos.password);
      assert.equal(await compare(datos.password, nuevo.password_hash), true);
      assert.equal("password" in nuevo, false);
      assert.equal("confirmar" in nuevo, false);
      assert.equal("id_rol" in nuevo, false);
      return cliente;
    },
  });
  assert.deepEqual(await registrar(registroSchema.parse(datos)), cliente);
  assert.equal(inserciones, 1);
});

test("correo existente devuelve 409 sin intentar insertar", async () => {
  const registrar = crearRegistroCliente({
    existeCorreo: async () => true,
    insertarCliente: async () => { assert.fail("No debe insertar un correo existente"); },
  });
  await assert.rejects(registrar(registroSchema.parse(datos)), (error: unknown) =>
    error instanceof ErrorApi && error.status === 409 && Boolean(error.errores?.correo));
});

test("convierte el duplicado simultáneo en 409 y conserva otros errores", async () => {
  const duplicado = Object.assign(new Error("duplicado"), { code: "23505", constraint: "usuario_correo_key" });
  const registrar = crearRegistroCliente({ existeCorreo: async () => false, insertarCliente: async () => { throw duplicado; } });
  await assert.rejects(registrar(registroSchema.parse(datos)), (error: unknown) => error instanceof ErrorApi && error.status === 409);
  const inesperado = Object.assign(new Error("otro error"), { code: "23505", constraint: "otra_restriccion" });
  const fallar = crearRegistroCliente({ existeCorreo: async () => false, insertarCliente: async () => { throw inesperado; } });
  await assert.rejects(fallar(registroSchema.parse(datos)), (error: unknown) => error === inesperado);
});

test("HTTP: 201 sin secretos, 400 por datos inválidos y 409 por correo duplicado", async () => {
  const app = express();
  app.use(express.json());
  let llamadas = 0;
  app.post("/api/auth/registro", crearControladorRegistro(async (entrada) => {
    llamadas++;
    assert.equal(entrada.correo, cliente.correo);
    if (llamadas > 1) throw new ErrorApi("Ese correo ya está registrado", 409, { correo: "Ese correo ya está registrado" });
    return cliente;
  }));
  app.use(manejarErrores);
  const servidor = app.listen(0, "127.0.0.1");
  try {
    await once(servidor, "listening");
    const direccion = servidor.address();
    assert.ok(direccion && typeof direccion !== "string");
    const enviar = (cuerpo: unknown) => fetch(`http://127.0.0.1:${direccion.port}/api/auth/registro`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo),
    });
    const invalida = await enviar({ ...datos, confirmar: "otra" });
    assert.equal(invalida.status, 400);
    assert.ok((await invalida.json()).errores.confirmar);
    assert.equal(llamadas, 0);
    const correcta = await enviar(datos);
    assert.equal(correcta.status, 201);
    const cuerpo = await correcta.json();
    assert.deepEqual(cuerpo.usuario, cliente);
    assert.equal("password_hash" in cuerpo.usuario, false);
    assert.equal("password" in cuerpo.usuario, false);
    const repetida = await enviar(datos);
    assert.equal(repetida.status, 409);
    assert.ok((await repetida.json()).errores.correo);
    const malformada = await fetch(`http://127.0.0.1:${direccion.port}/api/auth/registro`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: '{"password":',
    });
    assert.equal(malformada.status, 400);
    assert.equal((await malformada.json()).error, "El cuerpo de la solicitud debe ser JSON válido");
  } finally {
    await new Promise<void>((resolver, rechazar) => servidor.close((error) => error ? rechazar(error) : resolver()));
  }
});
