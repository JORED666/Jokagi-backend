// Capa service: reglas del negocio de las citas. No sabe nada de HTTP ni de SQL.
import type { Filtros } from "../../shared/filtros.ts";
import type { UsuarioSesion } from "../../shared/middlewares/autenticar.ts";
import * as repositorio from "./citas.repository.ts";

/** El admin ve toda la agenda; una estilista solo la suya, pida lo que pida. */
export function listarAgenda(filtros: Filtros, sesion: UsuarioSesion) {
  const estilista = sesion.rol === "estilista" ? sesion.id_usuario : filtros.estilista;
  return repositorio.listar({ ...filtros, estilista });
}
/** Mis citas: el cliente solo ve las suyas (el id sale del token, nunca de la URL). */
export function listarMisCitas(sesion: UsuarioSesion) {
  return repositorio.listar({ cliente: sesion.id_usuario });
}
