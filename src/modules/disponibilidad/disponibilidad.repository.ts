// Capa repository: SOLO consultas SQL a la tabla disponibilidad.
import { db } from "../../shared/db.ts";
import type { Filtros } from "../../shared/filtros.ts";

export interface Bloque {
  id_disponibilidad: number;
  id_estilista: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: "disponible" | "reservado";
}

export async function listar({ estilista, desde, hasta }: Filtros): Promise<Bloque[]> {
  const { rows } = await db.query<Bloque>(
    `SELECT id_disponibilidad, id_estilista, fecha, hora_inicio, hora_fin, estado
       FROM disponibilidad
      WHERE ($1::int IS NULL OR id_estilista = $1)
        AND ($2::date IS NULL OR fecha >= $2)
        AND ($3::date IS NULL OR fecha <= $3)
      ORDER BY fecha, hora_inicio`,
    [estilista ?? null, desde ?? null, hasta ?? null],
  );
  return rows;
}