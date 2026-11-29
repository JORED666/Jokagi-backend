// Tipos del módulo de servicios. Mismos nombres que la tabla "servicio"
// y que el tipo Servicio del front (modules/servicios/types.ts).
export interface Servicio {
  id_servicio: number;
  nombre_servicio: string;
  duracion_minutos: number;
  precio: number;
  activo: boolean;
}
