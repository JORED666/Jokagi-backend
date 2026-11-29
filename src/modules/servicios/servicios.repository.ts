// Capa repository: SOLO consultas SQL a la tabla servicio.
import { db } from "../../shared/db.ts";
import type { DatosServicio, Servicio } from "./servicios.types.ts";

const COLUMNAS = "id_servicio, nombre_servicio, duracion_minutos, precio, activo, imagen_path";

export async function buscarPorId(id: number): Promise<Servicio | undefined> {
  const { rows } = await db.query<Servicio>(`SELECT ${COLUMNAS} FROM servicio WHERE id_servicio = $1`, [id]);
  return rows[0];
}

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

export async function crear(d: DatosServicio, imagenPath: string | null = null): Promise<Servicio> {
  const { rows } = await db.query<Servicio>(
    `INSERT INTO servicio (nombre_servicio, duracion_minutos, precio, activo, imagen_path)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNAS}`,
    [d.nombre_servicio, d.duracion_minutos, d.precio, d.activo, imagenPath],
  );
  return rows[0];
}

export async function actualizar(id: number, d: DatosServicio, cambio?: { anterior: string | null; nueva: string | null }): Promise<Servicio | undefined> {
  const { rows } = await db.query<Servicio>(
    `UPDATE servicio SET nombre_servicio = $2, duracion_minutos = $3, precio = $4, activo = $5,
       imagen_path = CASE WHEN $6::boolean THEN $7::text ELSE imagen_path END
     WHERE id_servicio = $1 AND (NOT $6::boolean OR imagen_path IS NOT DISTINCT FROM $8::text)
     RETURNING ${COLUMNAS}`,
    [id, d.nombre_servicio, d.duracion_minutos, d.precio, d.activo,
      Boolean(cambio), cambio?.nueva ?? null, cambio?.anterior ?? null],
  );
  return rows[0];
}
