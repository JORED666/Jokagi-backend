// Capa repository: SOLO consultas SQL a la tabla servicio.
import { db } from "../../shared/db.ts";
import type { Servicio } from "./servicios.types.ts";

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
