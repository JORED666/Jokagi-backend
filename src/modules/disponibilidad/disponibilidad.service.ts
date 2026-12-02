// Capa service: reglas del negocio de la disponibilidad. No sabe nada de HTTP ni de SQL.
import { ErrorApi } from "../../shared/errores.ts";
import type { UsuarioSesion } from "../../shared/middlewares/autenticar.ts";
import * as repositorio from "./disponibilidad.repository.ts";
import type { DatosCrear } from "./disponibilidad.schemas.ts";

/** Fecha de hoy en Chiapas ("2026-11-30"), sin depender de la zona horaria del servidor. */
function hoy(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
}

/** La estilista crea bloques para sí misma (su id sale del token, nunca del body). */
export async function crearBloques(datos: DatosCrear, sesion: UsuarioSesion) {
  const desde = hoy();
  if (datos.bloques.some((b) => b.fecha < desde)) {
    throw new ErrorApi("No puedes crear horarios en fechas que ya pasaron", 400, { bloques: "Elige fechas desde hoy." });
  }

  try {
    const creados = await repositorio.crearBloques(sesion.id_usuario, datos.bloques);
    creados.sort((a, b) => (a.fecha + a.hora_inicio).localeCompare(b.fecha + b.hora_inicio));
    return {
      mensaje: `Se ${creados.length === 1 ? "creó 1 bloque" : `crearon ${creados.length} bloques`}`,
      bloques: creados,
    };
  } catch (error) {
    // 23P01 = restricción "sin traslape"; 23505 = mismo inicio repetido
    const codigo = (error as { code?: string }).code;
    if (codigo === "23P01" || codigo === "23505") {
      throw new ErrorApi("Alguno de los horarios se encima con uno que ya tienes. No se creó ninguno.", 409);
    }
    throw error;
  }
}

/** Solo se borra un bloque propio y libre. Uno reservado tiene una cita: primero se cancela. */
export async function borrarBloque(id: number, sesion: UsuarioSesion) {
  const bloque = await repositorio.buscarBloque(id);
  // A quien no le pertenece se le responde igual que si no existiera
  if (!bloque || bloque.id_estilista !== sesion.id_usuario) throw new ErrorApi("El horario no existe", 404);
  if (bloque.estado !== "disponible") {
    throw new ErrorApi("Ese horario ya está reservado. Cancela la cita primero.", 409);
  }

  try {
    if (!(await repositorio.borrarBloqueLibre(id, sesion.id_usuario))) {
      throw new ErrorApi("El horario cambió mientras tanto. Recarga e inténtalo de nuevo.", 409);
    }
  } catch (error) {
    if (error instanceof ErrorApi) throw error;
    // 23503: el bloque tuvo citas (aunque estén canceladas) y la BD conserva ese historial
    if ((error as { code?: string }).code === "23503") {
      throw new ErrorApi("Ese horario tiene historial de citas y no se puede borrar.", 409);
    }
    throw error;
  }
  return { mensaje: "El horario se borró", id_disponibilidad: id };
}
