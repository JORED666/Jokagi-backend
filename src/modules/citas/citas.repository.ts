// Capa repository: SOLO consultas SQL de citas.
import { db } from "../../shared/db.ts";
import type { Filtros } from "../../shared/filtros.ts";

/** Misma forma que el tipo CitaAgenda del front (modules/citas/types.ts). */
export interface CitaAgenda {
  id_cita: number;
  estado: "pendiente" | "confirmada" | "cancelada" | "completada";
  fecha_creacion: string;
  bloque: {
    id_disponibilidad: number;
    id_estilista: number;
    fecha: string;
    hora_inicio: string;
    hora_fin: string;
    estado: "disponible" | "reservado";
  };
  estilista: { id_estilista: number; nombre: string; especialidad: string };
  servicios: { id_servicio: number; nombre_servicio: string; duracion_minutos: number; precio: number; activo: boolean }[];
  cliente: { id_usuario: number; nombre: string; telefono: string };
}

/** Filtros de la agenda + "cliente" para Mis citas (solo las de ese cliente). */
export async function listar({ estilista, desde, hasta, cliente }: Filtros & { cliente?: number }): Promise<CitaAgenda[]> {
  const { rows } = await db.query<CitaAgenda>(
    `SELECT c.id_cita,
            c.estado,
            to_char(c.fecha_creacion, 'YYYY-MM-DD') AS fecha_creacion,
            json_build_object(
              'id_disponibilidad', d.id_disponibilidad, 'id_estilista', d.id_estilista,
              'fecha', d.fecha, 'hora_inicio', d.hora_inicio, 'hora_fin', d.hora_fin, 'estado', d.estado
            ) AS bloque,
            json_build_object('id_estilista', e.id_estilista, 'nombre', ue.nombre, 'especialidad', e.especialidad) AS estilista,
            COALESCE((
              SELECT json_agg(json_build_object(
                       'id_servicio', s.id_servicio, 'nombre_servicio', s.nombre_servicio,
                       'duracion_minutos', s.duracion_minutos, 'precio', s.precio, 'activo', s.activo
                     ) ORDER BY s.nombre_servicio)
                FROM cita_servicio cs
                JOIN servicio s ON s.id_servicio = cs.id_servicio
               WHERE cs.id_cita = c.id_cita
            ), '[]'::json) AS servicios,
            json_build_object('id_usuario', uc.id_usuario, 'nombre', uc.nombre, 'telefono', uc.telefono) AS cliente
       FROM cita c
       JOIN disponibilidad d ON d.id_disponibilidad = c.id_disponibilidad
       JOIN estilista e      ON e.id_estilista = d.id_estilista
       JOIN usuario ue       ON ue.id_usuario = e.id_estilista
       JOIN usuario uc       ON uc.id_usuario = c.id_usuario
      WHERE ($1::int IS NULL OR d.id_estilista = $1)
        AND ($2::date IS NULL OR d.fecha >= $2)
        AND ($3::date IS NULL OR d.fecha <= $3)
        AND ($4::int IS NULL OR c.id_usuario = $4)
      ORDER BY d.fecha, d.hora_inicio`,
    [estilista ?? null, desde ?? null, hasta ?? null, cliente ?? null],
  );
  return rows;
}
// ---------------------------------------------------------------------
// Agendar
// ---------------------------------------------------------------------

/** Cuántos de esos servicios existen y están activos. */
export async function contarServiciosActivos(ids: number[]): Promise<number> {
  const { rows } = await db.query<{ total: number }>(
    "SELECT COUNT(*)::int AS total FROM servicio WHERE id_servicio = ANY($1::int[]) AND activo",
    [ids],
  );
  return rows[0].total;
}

/** ¿Ese usuario existe y tiene rol cliente? (para cuando el admin agenda a nombre de alguien) */
export async function esCliente(idUsuario: number): Promise<boolean> {
  const { rows } = await db.query<{ es: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
        WHERE u.id_usuario = $1 AND r.nombre_rol = 'cliente'
     ) AS es`,
    [idUsuario],
  );
  return rows[0].es;
}

/**
 * Llama a la función agendar_cita() de la BD: en UNA transacción bloquea el horario,
 * revisa que esté libre y en el futuro, crea la cita, guarda sus servicios (el trigger
 * revisa que quepan en el bloque) y marca el bloque como reservado.
 */
export async function agendar(idUsuario: number, idDisponibilidad: number, servicios: number[]): Promise<number> {
  const { rows } = await db.query<{ id_cita: number }>(
    "SELECT agendar_cita($1, $2, $3::int[]) AS id_cita",
    [idUsuario, idDisponibilidad, servicios],
  );
  return rows[0].id_cita;
}

// ---------------------------------------------------------------------
// Cambiar estado (confirmar, completar, cancelar)
// ---------------------------------------------------------------------

export interface CitaParaCambio {
  id_cita: number;
  estado: string;
  id_usuario: number; // cliente
  id_estilista: number;
  ya_empezo: boolean; // la hora de inicio ya llegó
}

export async function buscarParaCambio(idCita: number): Promise<CitaParaCambio | null> {
  const { rows } = await db.query<CitaParaCambio>(
    `SELECT c.id_cita, c.estado, c.id_usuario, d.id_estilista,
            (d.fecha + d.hora_inicio) <= NOW() AS ya_empezo
       FROM cita c
       JOIN disponibilidad d ON d.id_disponibilidad = c.id_disponibilidad
      WHERE c.id_cita = $1`,
    [idCita],
  );
  return rows[0] ?? null;
}

/** Confirmar o completar. Solo cambia si sigue en el estado esperado (por si alguien la cambió antes). */
export async function cambiarEstado(idCita: number, de: string, a: string): Promise<boolean> {
  const { rowCount } = await db.query(
    "UPDATE cita SET estado = $3 WHERE id_cita = $1 AND estado = $2",
    [idCita, de, a],
  );
  return rowCount === 1;
}

/** Cancelar con la función de la BD: marca la cita cancelada y libera el horario en una transacción. */
export async function cancelar(idCita: number): Promise<void> {
  await db.query("SELECT cancelar_cita($1)", [idCita]);
}
