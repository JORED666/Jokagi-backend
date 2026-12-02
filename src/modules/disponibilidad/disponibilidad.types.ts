// Tipos del módulo de disponibilidad. Mismos nombres que la tabla y que el front.
export interface BloqueGuardado {
  id_disponibilidad: number;
  id_estilista: number;
  fecha: string; // "2026-12-03"
  hora_inicio: string; // "10:00:00"
  hora_fin: string;
  estado: "disponible" | "reservado";
}

/** Lo que manda el front para crear un bloque */
export interface BloqueNuevo {
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
}
