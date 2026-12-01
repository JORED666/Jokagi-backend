// Validación de lo que llega en el body de disponibilidad. El back nunca se fía del front.
import { z } from "zod";
import { ErrorApi } from "../../shared/errores.ts";

export const MAXIMO_BLOQUES = 200;

/** "2026-02-30" no existe: se comprueba que la fecha sobreviva a convertirla y regresarla */
function fechaReal(texto: string): boolean {
  const d = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

const fecha = z
  .string("Fecha inválida.")
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida.")
  .refine(fechaReal, "Fecha inválida.");

// "09:00" o "09:00:00"; se guarda siempre como "09:00:00"
const hora = z
  .string("Hora inválida.")
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Hora inválida.")
  .transform((h) => (h.length === 5 ? `${h}:00` : h));

const bloque = z
  .object({ fecha, hora_inicio: hora, hora_fin: hora })
  .strict()
  .refine((b) => b.hora_fin > b.hora_inicio, "La hora de fin debe ser posterior a la de inicio.");

/** POST /api/disponibilidad  ·  { bloques: [{ fecha, hora_inicio, hora_fin }] } */
const crearSchema = z
  .object({
    bloques: z
      .array(bloque, "Envía la lista de bloques.")
      .min(1, "Crea al menos un bloque.")
      .max(MAXIMO_BLOQUES, `Máximo ${MAXIMO_BLOQUES} bloques por solicitud.`),
  })
  .strict();

export type DatosCrear = z.infer<typeof crearSchema>;

export function validarCrear(body: unknown): DatosCrear {
  const resultado = crearSchema.safeParse(body);
  if (!resultado.success) {
    const mensaje = resultado.error.issues[0]?.message ?? "Revisa los horarios.";
    throw new ErrorApi("Revisa los horarios", 400, { bloques: mensaje });
  }
  return resultado.data;
}

/** El :id de la URL debe ser un número entero positivo. */
export function validarIdBloque(valor: unknown): number {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ErrorApi("El horario no existe", 404);
  return id;
}
