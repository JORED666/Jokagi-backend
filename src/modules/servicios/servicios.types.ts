// Tipos del módulo de servicios. Mismos nombres que la tabla "servicio"
// y que el tipo Servicio del front (modules/servicios/types.ts).
export interface Servicio {
  id_servicio: number;
  nombre_servicio: string;
  duracion_minutos: number;
  precio: number;
  activo: boolean;
  imagen_path: string | null;
}

/** Lo que llega en el body al crear o editar (todo menos el id). */
export type DatosServicio = Omit<Servicio, "id_servicio" | "imagen_path">;

export interface ServicioRespuesta extends Omit<Servicio, "imagen_path"> {
  imagen_url: string | null;
}
