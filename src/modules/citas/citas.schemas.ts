// Validación de lo que llega en el body de las citas. El back nunca se fía del front.
import { z } from "zod";
import { ErrorApi } from "../../shared/errores.ts";

const id = (mensaje: string) => z.number(mensaje).int(mensaje).positive(mensaje);

/** POST /api/citas  ·  { id_disponibilidad, servicios: [ids], id_usuario? (solo admin) } */
const agendarSchema = z.object({
  id_disponibilidad: id("Elige un horario válido."),
  servicios: z.array(id("Servicio inválido."), "Elige al menos un servicio.")
    .min(1, "Elige al menos un servicio.")
    .max(10, "Máximo 10 servicios por cita.")
    .refine((lista) => new Set(lista).size === lista.length, "No repitas servicios."),
  id_usuario: id("Cliente inválido.").optional(), // el admin agenda a nombre de un cliente
}).strict();

export type DatosAgendar = z.infer<typeof agendarSchema>;

export function validarAgendar(body: unknown): DatosAgendar {
  const resultado = agendarSchema.safeParse(body);
  if (!resultado.success) {
    const errores: Record<string, string> = {};
    for (const problema of resultado.error.issues) {
      const campo = String(problema.path[0] ?? "formulario");
      errores[campo] ??= campo === "formulario" ? "Envía solo id_disponibilidad, servicios e id_usuario." : problema.message;
    }
    throw new ErrorApi("Revisa los datos de la cita", 400, errores);
  }
  return resultado.data;
}
