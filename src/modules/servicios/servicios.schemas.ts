// Validación de lo que llega en el body. El front valida lo mismo, pero el back nunca se fía.
import { ErrorApi } from "../../shared/errores.ts";
import type { DatosServicio } from "./servicios.types.ts";

const LIMITES = { nombreMax: 100, duracionMin: 1, duracionMax: 600, precioMax: 999999.99 };

/** Revisa el body de POST/PUT. Si algo está mal, responde 400 con { error, errores: { campo: mensaje } }. */
export function validarDatosServicio(body: unknown, multipart = false): DatosServicio {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ErrorApi("Envía los campos del servicio", 400);
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const errores: Record<string, string> = {};

  const nombre = typeof b.nombre_servicio === "string" ? b.nombre_servicio.trim() : "";
  if (!nombre) errores.nombre_servicio = "El nombre es obligatorio";
  else if (nombre.length > LIMITES.nombreMax) errores.nombre_servicio = `Máximo ${LIMITES.nombreMax} caracteres`;

  const duracion = numero(b.duracion_minutos, multipart);
  if (!Number.isInteger(duracion) || (duracion as number) < LIMITES.duracionMin || (duracion as number) > LIMITES.duracionMax) {
    errores.duracion_minutos = `Debe ser un entero entre ${LIMITES.duracionMin} y ${LIMITES.duracionMax} minutos`;
  }

  const precio = numero(b.precio, multipart);
  if (typeof precio !== "number" || !Number.isFinite(precio) || precio < 0 || precio > LIMITES.precioMax) {
    errores.precio = "Escribe un precio válido";
  }

  const activo = booleano(b.activo, multipart);
  if (b.activo !== undefined && typeof activo !== "boolean") errores.activo = "Debe ser verdadero o falso";
  for (const campo of ["imagen_path", "imagen_url", "imagen"]) {
    if (campo in b) errores[campo] = "La imagen debe enviarse como archivo en el campo imagen";
  }

  if (Object.keys(errores).length > 0) throw new ErrorApi("Revisa los datos del servicio", 400, errores);

  return {
    nombre_servicio: nombre,
    duracion_minutos: duracion as number,
    precio: precio as number,
    activo: (activo as boolean | undefined) ?? true,
  };
}

function numero(valor: unknown, multipart: boolean): unknown {
  return multipart && typeof valor === "string" && valor.trim() !== "" ? Number(valor) : valor;
}

function booleano(valor: unknown, multipart: boolean): unknown {
  if (multipart && valor === "true") return true;
  if (multipart && valor === "false") return false;
  return valor;
}

export function validarEliminarImagen(body: unknown, multipart: boolean, hayImagen: boolean, creando = false): boolean {
  const valor = booleano((body as Record<string, unknown> | undefined)?.eliminar_imagen, multipart);
  if (valor !== undefined && typeof valor !== "boolean") {
    throw new ErrorApi("Revisa los datos de la imagen", 400, { eliminar_imagen: "Debe ser verdadero o falso" });
  }
  if (valor === true && (hayImagen || creando)) {
    throw new ErrorApi("Revisa los datos de la imagen", 400, { eliminar_imagen: creando
      ? "Solo se puede eliminar una imagen al editar un servicio"
      : "No puedes subir y eliminar una imagen a la vez" });
  }
  return valor === true;
}

/** El id de la URL (/servicios/:id) debe ser un entero positivo. */
export function validarId(texto: string): number {
  if (!/^\d+$/.test(texto) || Number(texto) < 1) throw new ErrorApi("Id de servicio inválido", 400);
  return Number(texto);
}
