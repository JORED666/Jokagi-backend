import type { BloqueGuardado, BloqueNuevo } from "./disponibilidad.types.ts";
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
// ---------------------------------------------------------------------
// Crear y borrar bloques (estilista)
// ---------------------------------------------------------------------

/** Crea todos los bloques en UNA sola instrucción: o se crean todos o ninguno. */
export async function crearBloques(idEstilista: number, bloques: BloqueNuevo[]): Promise<BloqueGuardado[]> {
  const { rows } = await db.query<BloqueGuardado>(
    `INSERT INTO disponibilidad (id_estilista, fecha, hora_inicio, hora_fin)
     SELECT $1::int, t.fecha, t.hora_inicio, t.hora_fin
       FROM unnest($2::date[], $3::time[], $4::time[]) AS t(fecha, hora_inicio, hora_fin)
     RETURNING id_disponibilidad, id_estilista, fecha, hora_inicio, hora_fin, estado`,
    [idEstilista, bloques.map((b) => b.fecha), bloques.map((b) => b.hora_inicio), bloques.map((b) => b.hora_fin)],
  );
  return rows;
}

export async function buscarBloque(id: number): Promise<{ id_estilista: number; estado: string } | null> {
  const { rows } = await db.query<{ id_estilista: number; estado: string }>(
    "SELECT id_estilista, estado FROM disponibilidad WHERE id_disponibilidad = $1",
    [id],
  );
  return rows[0] ?? null;
}

/** Borra solo si sigue libre y es de esa estilista (por si cambió entre buscarlo y borrarlo). */
export async function borrarBloqueLibre(id: number, idEstilista: number): Promise<boolean> {
  const { rowCount } = await db.query(
    "DELETE FROM disponibilidad WHERE id_disponibilidad = $1 AND id_estilista = $2 AND estado = 'disponible'",
    [id, idEstilista],
  );
  return rowCount === 1;
}
