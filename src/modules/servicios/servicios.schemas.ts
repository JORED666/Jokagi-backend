// Validación de lo que llega en el body. El front valida lo mismo, pero el back nunca se fía.
import { ErrorApi } from "../../shared/errores.ts";
import type { DatosServicio } from "./servicios.types.ts";

const LIMITES = { nombreMax: 100, duracionMin: 1, duracionMax: 600, precioMax: 999999.99 };

/** Revisa el body de POST/PUT. Si algo está mal, responde 400 con { error, errores: { campo: mensaje } }. */
export function validarDatosServicio(body: unknown): DatosServicio {
  const b = (body ?? {}) as Record<string, unknown>;
  const errores: Record<string, string> = {};

  const nombre = typeof b.nombre_servicio === "string" ? b.nombre_servicio.trim() : "";
  if (!nombre) errores.nombre_servicio = "El nombre es obligatorio";
  else if (nombre.length > LIMITES.nombreMax) errores.nombre_servicio = `Máximo ${LIMITES.nombreMax} caracteres`;

  const duracion = b.duracion_minutos;
  if (!Number.isInteger(duracion) || (duracion as number) < LIMITES.duracionMin || (duracion as number) > LIMITES.duracionMax) {
    errores.duracion_minutos = `Debe ser un entero entre ${LIMITES.duracionMin} y ${LIMITES.duracionMax} minutos`;
  }

  const precio = b.precio;
  if (typeof precio !== "number" || !Number.isFinite(precio) || precio < 0 || precio > LIMITES.precioMax) {
    errores.precio = "Escribe un precio válido";
  }

  if (b.activo !== undefined && typeof b.activo !== "boolean") errores.activo = "Debe ser verdadero o falso";

  if (Object.keys(errores).length > 0) throw new ErrorApi("Revisa los datos del servicio", 400, errores);

  return {
    nombre_servicio: nombre,
    duracion_minutos: duracion as number,
    precio: precio as number,
    activo: (b.activo as boolean | undefined) ?? true,
  };
}

/** El id de la URL (/servicios/:id) debe ser un entero positivo. */
export function validarId(texto: string): number {
  if (!/^\d+$/.test(texto) || Number(texto) < 1) throw new ErrorApi("Id de servicio inválido", 400);
  return Number(texto);
}