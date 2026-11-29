import assert from "node:assert/strict";
import { once } from "node:events";
import { mock, test } from "node:test";
import express from "express";
import type { Servicio } from "../src/modules/servicios/servicios.types.ts";

process.env.DATABASE_URL = "postgresql://pruebas:pruebas@localhost:5432/pruebas";
process.env.JWT_SECRET = "secreto-solo-para-pruebas-de-imagenes-32-bytes";
process.env.SUPABASE_URL = "https://storage.test";
process.env.SUPABASE_SECRET_KEY = "clave-falsa-solo-pruebas";
process.env.SUPABASE_STORAGE_BUCKET = "servicios";

const { crearGestionServicios } = await import("../src/modules/servicios/servicios.service.ts");
const { validarDatosServicio, validarEliminarImagen } = await import("../src/modules/servicios/servicios.schemas.ts");
const { rutasServicios } = await import("../src/modules/servicios/servicios.routes.ts");
const { firmarToken } = await import("../src/modules/auth/auth.token.ts");
const { manejarErrores, ErrorApi } = await import("../src/shared/errores.ts");
const { db } = await import("../src/shared/db.ts");
const storage = await import("../src/shared/storage.ts");
const { config } = await import("../src/shared/config.ts");

const datos = { nombre_servicio: "Corte", duracion_minutos: 30, precio: 150, activo: true };
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jhYQAAAAASUVORK5CYII=", "base64");
const imagen = { contenido: png, mime: "image/png" as const, extension: "png" as const };

function escenario(ruta: string | null = "anterior.png") {
  let fila: Servicio = { ...datos, id_servicio: 1, imagen_path: ruta };
  const eliminadas: string[] = [];
  let subidas = 0;
  const dependencias = {
    repositorio: {
      listar: async (_inactivos: boolean) => [fila],
      buscarPorNombre: async (_nombre: string) => undefined as Servicio | undefined,
      buscarPorId: async (_id: number) => fila as Servicio | undefined,
      crear: async (entrada: typeof datos, imagenPath: string | null = null) => (fila = { ...entrada, id_servicio: 1, imagen_path: imagenPath }),
      actualizar: async (_id: number, entrada: typeof datos, cambio?: { anterior: string | null; nueva: string | null }) => {
        fila = { ...fila, ...entrada, imagen_path: cambio ? cambio.nueva : fila.imagen_path };
        return fila as Servicio | undefined;
      },
    },
    subirImagen: async () => { subidas++; return "nueva.png"; },
    eliminarImagen: async (ruta: string) => { eliminadas.push(ruta); },
    obtenerUrlImagen: (ruta: string | null) => ruta ? `https://storage.test/${ruta}` : null,
  };
  return { dependencias, eliminadas, subidas: () => subidas, gestion: crearGestionServicios(dependencias) };
}

test("acepta JSON y convierte números y booleanos solo en multipart", () => {
  assert.deepEqual(validarDatosServicio(datos), datos);
  const formulario = { ...datos, duracion_minutos: "30", precio: "150.50", activo: "false" };
  assert.deepEqual(validarDatosServicio(formulario, true), { ...datos, precio: 150.5, activo: false });
  assert.throws(() => validarDatosServicio(formulario), ErrorApi);
  for (const entrada of [{ ...formulario, precio: "" }, { ...formulario, activo: "si" }, { ...datos, imagen_path: "ajena.png" }, { ...datos, imagen_url: "https://ajena.test" }]) {
    assert.throws(() => validarDatosServicio(entrada, true), ErrorApi);
  }
  assert.equal(validarEliminarImagen({ eliminar_imagen: "false" }, true, false), false);
  assert.equal(validarEliminarImagen({ eliminar_imagen: "true" }, true, false), true);
  assert.throws(() => validarEliminarImagen({ eliminar_imagen: true }, false, true), ErrorApi);
  assert.throws(() => validarEliminarImagen({ eliminar_imagen: true }, false, false, true), ErrorApi);
});

test("crear con imagen devuelve URL; crear sin imagen devuelve null sin subir", async () => {
  const con = escenario(null);
  const respuesta = await con.gestion.crearServicio(datos, imagen);
  assert.equal(respuesta.imagen_url, "https://storage.test/nueva.png");
  assert.equal("imagen_path" in respuesta, false);
  const sin = escenario(null);
  assert.equal((await sin.gestion.crearServicio(datos)).imagen_url, null);
  assert.equal(sin.subidas(), 0);
});

test("al editar conserva, reemplaza o quita la imagen según la acción explícita", async () => {
  const conserva = escenario();
  assert.equal((await conserva.gestion.actualizarServicio(1, datos)).imagen_url, "https://storage.test/anterior.png");
  assert.deepEqual(conserva.eliminadas, []);
  assert.equal(conserva.subidas(), 0);
  const reemplaza = escenario();
  assert.equal((await reemplaza.gestion.actualizarServicio(1, datos, { imagen })).imagen_url, "https://storage.test/nueva.png");
  assert.deepEqual(reemplaza.eliminadas, ["anterior.png"]);
  const quita = escenario();
  assert.equal((await quita.gestion.actualizarServicio(1, datos, { eliminar: true })).imagen_url, null);
  assert.deepEqual(quita.eliminadas, ["anterior.png"]);
});

test("fallo de BD limpia la imagen nueva y mantiene la anterior", async () => {
  const caso = escenario();
  const error = new Error("fallo de BD simulado");
  caso.dependencias.repositorio.actualizar = async () => { throw error; };
  await assert.rejects(caso.gestion.actualizarServicio(1, datos, { imagen }), (recibido) => recibido === error);
  assert.deepEqual(caso.eliminadas, ["nueva.png"]);
  const alta = escenario();
  alta.dependencias.repositorio.crear = async () => { throw error; };
  await assert.rejects(alta.gestion.crearServicio(datos, imagen), (recibido) => recibido === error);
  assert.deepEqual(alta.eliminadas, ["nueva.png"]);
});

test("si falla la carga no se crea el servicio ni se modifica su imagen", async () => {
  const caso = escenario();
  const error = new ErrorApi("Storage no disponible", 502);
  caso.dependencias.subirImagen = async () => { throw error; };
  caso.dependencias.repositorio.crear = async () => { assert.fail("No debe guardar sin completar la carga"); };
  caso.dependencias.repositorio.actualizar = async () => { assert.fail("No debe modificar la imagen anterior"); };
  await assert.rejects(caso.gestion.crearServicio(datos, imagen), (recibido) => recibido === error);
  await assert.rejects(caso.gestion.actualizarServicio(1, datos, { imagen }), (recibido) => recibido === error);
  assert.deepEqual(caso.eliminadas, []);
});

test("conflicto concurrente devuelve 409 y no borra la imagen anterior", async () => {
  const caso = escenario();
  caso.dependencias.repositorio.actualizar = async () => undefined;
  await assert.rejects(caso.gestion.actualizarServicio(1, datos, { imagen }), (error) => error instanceof ErrorApi && error.status === 409);
  assert.deepEqual(caso.eliminadas, ["nueva.png"]);
});

test("un fallo al limpiar no convierte un guardado exitoso en error", async () => {
  const caso = escenario();
  caso.dependencias.eliminarImagen = async () => { throw new Error("Storage no disponible"); };
  const advertencia = mock.method(console, "warn", () => {});
  try {
    assert.equal((await caso.gestion.actualizarServicio(1, datos, { imagen })).imagen_url, "https://storage.test/nueva.png");
    assert.equal(advertencia.mock.callCount(), 1);
  } finally { advertencia.mock.restore(); }
});

test("Storage construye URL pública codificada y exige credencial solo para escribir", async () => {
  assert.equal(storage.obtenerUrlImagen("cortes/foto uno.png"), "https://storage.test/storage/v1/object/public/servicios/cortes/foto%20uno.png");
  const claveAnterior = config.supabaseSecretKey;
  config.supabaseSecretKey = "";
  try { await assert.rejects(storage.subirImagen(imagen), (error) => error instanceof ErrorApi && error.status === 503); }
  finally { config.supabaseSecretKey = claveAnterior; }
});

test("HTTP real: permisos, imagen válida, firma falsa, archivo grande y formulario JSON", async () => {
  let consultas = 0;
  let subidas = 0;
  const consulta = mock.method(db, "query", async (sql: string, valores: unknown[]) => {
    consultas++;
    if (sql.includes("WHERE lower(nombre_servicio)")) return { rows: [] };
    if (sql.includes("INSERT INTO servicio")) return { rows: [{ ...datos, id_servicio: 1, imagen_path: valores[4] }] };
    throw new Error("Consulta inesperada en la prueba");
  });
  const fetchOriginal = globalThis.fetch;
  const solicitudes: string[] = [];
  const red = mock.method(globalThis, "fetch", async (url: Parameters<typeof fetch>[0], opciones?: RequestInit) => {
    const direccion = String(url);
    assert.ok(direccion.startsWith("https://storage.test/storage/v1/"));
    solicitudes.push(direccion);
    if (opciones?.method === "POST" && direccion.includes("/object/servicios/")) {
      subidas++;
      return new Response(JSON.stringify({ Key: "servicios/imagen.png" }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: "fallo simulado" }), { status: 500 });
  });
  const app = express();
  app.use(express.json());
  app.use("/api/servicios", rutasServicios);
  app.use(manejarErrores);
  const servidor = app.listen(0, "127.0.0.1");
  try {
    await once(servidor, "listening");
    const direccion = servidor.address();
    assert.ok(direccion && typeof direccion !== "string");
    const url = `http://127.0.0.1:${direccion.port}/api/servicios`;
    const admin = await firmarToken({ id_usuario: 1, rol: "administrador" });
    const cliente = await firmarToken({ id_usuario: 2, rol: "cliente" });
    const formulario = (contenido: Uint8Array = png, mime = "image/png", campo = "imagen") => {
      const body = new FormData();
      for (const [campo, valor] of Object.entries(datos)) body.append(campo, String(valor));
      body.append(campo, new Blob([new Uint8Array(contenido)], { type: mime }), "foto.png");
      return body;
    };
    const enviar = (body: FormData, token?: string) => fetchOriginal(url, { method: "POST", body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    assert.equal((await enviar(formulario())).status, 401);
    assert.equal((await enviar(formulario(), cliente)).status, 403);
    assert.equal(consultas, 0);
    assert.equal(subidas, 0);
    assert.equal((await enviar(formulario(Buffer.from("no es PNG")), admin)).status, 400);
    assert.equal((await enviar(formulario(png, "image/jpeg"), admin)).status, 400);
    assert.equal((await enviar(formulario(png, "image/png", "otro"), admin)).status, 400);
    assert.equal((await enviar(formulario(Buffer.alloc(5 * 1024 * 1024 + 1)), admin)).status, 413);
    assert.equal(subidas, 0);
    const respuesta = await enviar(formulario(), admin);
    assert.equal(respuesta.status, 201);
    const servicio = await respuesta.json();
    assert.match(servicio.imagen_url, /^https:\/\/storage.test\/storage\/v1\/object\/public\/servicios\/[a-f0-9-]+\.png$/);
    assert.equal("imagen_path" in servicio, false);
    assert.equal(subidas, 1);
    assert.equal(solicitudes.length, 1);
    const json = await fetchOriginal(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${admin}` }, body: JSON.stringify(datos) });
    assert.equal(json.status, 201);
    assert.equal((await json.json()).imagen_url, null);
  } finally {
    consulta.mock.restore();
    red.mock.restore();
    await new Promise<void>((resolver, rechazar) => servidor.close((error) => error ? rechazar(error) : resolver()));
  }
});
