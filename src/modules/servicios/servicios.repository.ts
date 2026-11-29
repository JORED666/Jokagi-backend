// Capa repository: SOLO consultas SQL a la tabla servicio.
import { db } from "../../shared/db.ts";
import type { DatosServicio, Servicio } from "./servicios.types.ts";

const COLUMNAS = "id_servicio, nombre_servicio, duracion_minutos, precio, activo";

export async function listar(incluirInactivos: boolean): Promise<Servicio[]> {
  const { rows } = await db.query<Servicio>(
    `SELECT ${COLUMNAS}
       FROM servicio
      WHERE activo OR $1
      ORDER BY nombre_servicio`,
    [incluirInactivos],
  );
  return rows;
}

export async function buscarPorNombre(nombre: string): Promise<Servicio | undefined> {
  const { rows } = await db.query<Servicio>(
    `SELECT ${COLUMNAS} FROM servicio WHERE lower(nombre_servicio) = lower($1)`,
    [nombre],
  );
  return rows[0];
}

export async function crear(d: DatosServicio): Promise<Servicio> {
  const { rows } = await db.query<Servicio>(
    `INSERT INTO servicio (nombre_servicio, duracion_minutos, precio, activo)
     VALUES ($1, $2, $3, $4) RETURNING ${COLUMNAS}`,
    [d.nombre_servicio, d.duracion_minutos, d.precio, d.activo],
  );
  return rows[0];
}

export async function actualizar(id: number, d: DatosServicio): Promise<Servicio | undefined> {
  const { rows } = await db.query<Servicio>(
    `UPDATE servicio SET nombre_servicio = $2, duracion_minutos = $3, precio = $4, activo = $5
     WHERE id_servicio = $1 RETURNING ${COLUMNAS}`,
    [id, d.nombre_servicio, d.duracion_minutos, d.precio, d.activo],
  );
  return rows[0];
}