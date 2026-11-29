// Capa repository: SOLO consultas SQL.
import { db } from "../../shared/db.ts";
import type { Estilista } from "./estilistas.types.ts";

/** Todas las estilistas con su nombre (la tabla estilista extiende a usuario). */
export async function listar(): Promise<Estilista[]> {
  const { rows } = await db.query<Estilista>(
    `SELECT e.id_estilista, u.nombre, e.especialidad
       FROM estilista e
       JOIN usuario u ON u.id_usuario = e.id_estilista
      ORDER BY u.nombre`,
  );
  return rows;
}
