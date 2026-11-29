// Capa service: las reglas del negocio de los servicios. No sabe nada de HTTP ni de SQL.
import { ErrorApi } from "../../shared/errores.ts";
import * as repositorio from "./servicios.repository.ts";
import type { DatosServicio } from "./servicios.types.ts";

interface OpcionesListado {
  incluirInactivos: boolean;
}

/** Catálogo: por defecto solo los activos; el admin puede pedir también los inactivos. */
export async function listarServicios({ incluirInactivos }: OpcionesListado) {
  // TODO auth: solo el administrador puede ver los inactivos (cuando exista el login)
  return repositorio.listar(incluirInactivos);
}

/** No puede haber dos servicios con el mismo nombre (sin importar mayúsculas). */
async function asegurarNombreLibre(nombre: string, idActual?: number) {
  const existente = await repositorio.buscarPorNombre(nombre);
  if (existente && existente.id_servicio !== idActual) {
    throw new ErrorApi("Ya existe un servicio con ese nombre", 409, {
      nombre_servicio: "Ya existe un servicio con ese nombre",
    });
  }
}

export async function crearServicio(datos: DatosServicio) {
  await asegurarNombreLibre(datos.nombre_servicio);
  return repositorio.crear(datos);
}

export async function actualizarServicio(id: number, datos: DatosServicio) {
  await asegurarNombreLibre(datos.nombre_servicio, id);
  const servicio = await repositorio.actualizar(id, datos);
  if (!servicio) throw new ErrorApi("El servicio no existe", 404);
  return servicio;
}