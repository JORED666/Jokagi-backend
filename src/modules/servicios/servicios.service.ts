// Capa service: las reglas del negocio de los servicios. No sabe nada de HTTP ni de SQL.
import * as repositorio from "./servicios.repository.ts";

interface OpcionesListado {
  incluirInactivos: boolean;
}

/** Catálogo: por defecto solo los activos; el admin puede pedir también los inactivos. */
export async function listarServicios({ incluirInactivos }: OpcionesListado) {
  // TODO auth: solo el administrador puede ver los inactivos (cuando exista el login)
  return repositorio.listar(incluirInactivos);
}
