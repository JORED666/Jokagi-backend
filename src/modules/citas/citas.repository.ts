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