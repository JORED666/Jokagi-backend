// Filtros de la URL que comparten disponibilidad y citas: ?estilista= &desde= &hasta=
import { z } from "zod";
import { ErrorApi } from "./errores.ts";

const fecha = z.iso.date("Usa el formato AAAA-MM-DD.");

const filtrosSchema = z.object({
  estilista: z.coerce.number("Id de estilista inválido.").int().positive("Id de estilista inválido.").optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
});

export type Filtros = z.infer<typeof filtrosSchema>;

export function validarFiltros(query: unknown): Filtros {
  const resultado = filtrosSchema.safeParse(query);
  if (!resultado.success) {
    const errores: Record<string, string> = {};
    for (const problema of resultado.error.issues) errores[String(problema.path[0])] ??= problema.message;
    throw new ErrorApi("Revisa los filtros de la consulta", 400, errores);
  }
  return resultado.data;
}