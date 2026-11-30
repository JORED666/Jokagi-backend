// Capa service: reglas del negocio de las citas. No sabe nada de HTTP ni de SQL.
import { ErrorApi } from "../../shared/errores.ts";
import type { Filtros } from "../../shared/filtros.ts";
import type { UsuarioSesion } from "../../shared/middlewares/autenticar.ts";
import * as repositorio from "./citas.repository.ts";
import type { DatosAgendar, NuevoEstado } from "./citas.schemas.ts";

/** El admin ve toda la agenda; una estilista solo la suya, pida lo que pida. */
export function listarAgenda(filtros: Filtros, sesion: UsuarioSesion) {
  const estilista = sesion.rol === "estilista" ? sesion.id_usuario : filtros.estilista;
  return repositorio.listar({ ...filtros, estilista });
}
/** Mis citas: el cliente solo ve las suyas (el id sale del token, nunca de la URL). */
export function listarMisCitas(sesion: UsuarioSesion) {
  return repositorio.listar({ cliente: sesion.id_usuario });
}

// ---------------------------------------------------------------------
// Agendar
// ---------------------------------------------------------------------

/** Errores que lanza agendar_cita() en la BD -> respuesta clara para el front. */
function traducirErrorBD(error: unknown): never {
  const e = error as { code?: string; message?: string; constraint?: string };
  const mensaje = e.message ?? "";
  if (e.code === "P0001") { // RAISE EXCEPTION dentro de agendar_cita() o del trigger
    if (mensaje.includes("ya fue reservado")) throw new ErrorApi("Ese horario acaba de ser reservado. Elige otro.", 409);
    if (mensaje.includes("ya pasó")) throw new ErrorApi("Ese horario ya pasó. Elige otro.", 409);
    if (mensaje.includes("no existe")) throw new ErrorApi("Ese horario no existe.", 404);
    if (mensaje.startsWith("Los servicios suman")) {
      throw new ErrorApi("Los servicios elegidos no caben en ese horario. Elige uno más largo o menos servicios.", 400);
    }
  }
  if (e.code === "23505" && e.constraint === "uq_cita_bloque_activo") {
    throw new ErrorApi("Ese horario acaba de ser reservado. Elige otro.", 409);
  }
  throw error; // inesperado: el manejador general responde 500
}

/**
 * El cliente agenda para sí mismo (su id sale del token).
 * El admin agenda a nombre de un cliente: debe mandar id_usuario.
 */
export async function agendarCita(datos: DatosAgendar, sesion: UsuarioSesion) {
  let idCliente = sesion.id_usuario;
  if (sesion.rol === "administrador") {
    if (!datos.id_usuario) throw new ErrorApi("Elige el cliente de la cita", 400, { id_usuario: "Elige el cliente." });
    if (!(await repositorio.esCliente(datos.id_usuario))) {
      throw new ErrorApi("Ese usuario no es un cliente", 400, { id_usuario: "Elige un cliente válido." });
    }
    idCliente = datos.id_usuario;
  } else if (datos.id_usuario !== undefined && datos.id_usuario !== sesion.id_usuario) {
    throw new ErrorApi("Solo puedes agendar citas para ti", 403);
  }

  // agendar_cita() no revisa si el servicio sigue activo: esa regla va aquí
  if ((await repositorio.contarServiciosActivos(datos.servicios)) !== datos.servicios.length) {
    throw new ErrorApi("Alguno de los servicios ya no está disponible", 400, { servicios: "Elige servicios del catálogo." });
  }

  try {
    return await repositorio.agendar(idCliente, datos.id_disponibilidad, datos.servicios);
  } catch (error) {
    traducirErrorBD(error);
  }
}

// ---------------------------------------------------------------------
// Cambiar estado
// ---------------------------------------------------------------------

/** Qué cambios puede hacer cada rol (desde -> hacia). */
const CAMBIOS: Record<UsuarioSesion["rol"], Record<string, NuevoEstado[]>> = {
  cliente: { pendiente: ["cancelada"], confirmada: ["cancelada"] },
  estilista: { pendiente: ["confirmada"], confirmada: ["completada"] },
  administrador: { pendiente: ["confirmada", "cancelada"], confirmada: ["completada", "cancelada"] },
};

const MENSAJES: Record<NuevoEstado, string> = {
  confirmada: "La cita quedó confirmada",
  completada: "La cita quedó completada",
  cancelada: "La cita quedó cancelada",
};

/**
 * Cliente: cancela SUS citas antes de que empiecen.
 * Estilista: confirma y completa SUS citas (completar solo cuando ya empezó).
 * Admin: cualquiera de los cambios válidos.
 */
export async function cambiarEstadoCita(idCita: number, nuevo: NuevoEstado, sesion: UsuarioSesion) {
  const cita = await repositorio.buscarParaCambio(idCita);
  // A quien no le pertenece la cita se le responde igual que si no existiera
  const esSuya =
    sesion.rol === "administrador" ||
    (sesion.rol === "cliente" && cita?.id_usuario === sesion.id_usuario) ||
    (sesion.rol === "estilista" && cita?.id_estilista === sesion.id_usuario);
  if (!cita || !esSuya) throw new ErrorApi("La cita no existe", 404);

  if (!(CAMBIOS[sesion.rol][cita.estado] ?? []).includes(nuevo)) {
    throw new ErrorApi(`No se puede pasar una cita ${cita.estado} a ${nuevo}`, 409);
  }
  if (nuevo === "completada" && !cita.ya_empezo) {
    throw new ErrorApi("Solo puedes completar una cita cuando ya llegó su hora", 409);
  }
  if (nuevo === "cancelada" && sesion.rol === "cliente" && cita.ya_empezo) {
    throw new ErrorApi("Ya no puedes cancelar una cita que ya empezó. Comunícate con el salón.", 409);
  }

  if (nuevo === "cancelada") {
    try {
      await repositorio.cancelar(idCita);
    } catch (error) {
      if ((error as { code?: string }).code === "P0001") throw new ErrorApi("La cita ya no se puede cancelar", 409);
      throw error;
    }
  } else if (!(await repositorio.cambiarEstado(idCita, cita.estado, nuevo))) {
    throw new ErrorApi("La cita cambió mientras tanto. Recarga e inténtalo de nuevo.", 409);
  }
  return { mensaje: MENSAJES[nuevo], id_cita: idCita, estado: nuevo };
}
