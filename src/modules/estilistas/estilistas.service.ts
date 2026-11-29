// Capa service: reglas del negocio de las estilistas.
import * as repositorio from "./estilistas.repository.ts";

/** Lista pública de estilistas (para elegir con quién agendar). */
export async function listarEstilistas() {
  return repositorio.listar();
}
