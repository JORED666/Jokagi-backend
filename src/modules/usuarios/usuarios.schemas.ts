// Validación del body (con zod, igual que el registro de auth).
import { z } from "zod";

const nombre = z.string().trim().min(2, "Escribe el nombre completo.").max(100, "Máximo 100 caracteres.");
const correo = z
  .string()
  .trim()
  .toLowerCase()
  .max(150, "Máximo 150 caracteres.")
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Escribe un correo válido.");
const telefono = z.string().regex(/^\d{10}$/, "Escribe los 10 dígitos del teléfono.");
const especialidad = z.string().trim().min(1, "Indica la especialidad.").max(100, "Máximo 100 caracteres.");

/** POST /api/usuarios: el administrador crea una cuenta. */
export const crearUsuarioSchema = z
  .object({
    nombre,
    correo,
    telefono,
    rol: z.enum(["cliente", "estilista", "administrador"], { error: "Elige un rol válido." }),
    especialidad: especialidad.nullish(),
    password: z
      .string()
      .min(8, "Usa al menos 8 caracteres, con letras y números.")
      .refine((v) => /[a-záéíóúüñ]/i.test(v) && /\d/.test(v), "Usa al menos 8 caracteres, con letras y números.")
      .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "La contraseña no puede superar 72 bytes."),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.rol === "estilista" && !d.especialidad) {
      ctx.addIssue({ code: "custom", path: ["especialidad"], message: "Indica la especialidad." });
    }
  });

/** PUT /api/usuarios/:id: el rol viaja pero no se puede cambiar (el service lo comprueba). */
export const editarUsuarioSchema = z
  .object({
    nombre,
    correo,
    telefono,
    rol: z.enum(["cliente", "estilista", "administrador"], { error: "Elige un rol válido." }),
    especialidad: especialidad.nullish(),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.rol === "estilista" && !d.especialidad) {
      ctx.addIssue({ code: "custom", path: ["especialidad"], message: "Indica la especialidad." });
    }
  });

export type DatosCrearUsuario = z.infer<typeof crearUsuarioSchema>;
export type DatosEditarUsuario = z.infer<typeof editarUsuarioSchema>;

/** Convierte los problemas de zod en { campo: mensaje } para el front. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const problema of error.issues) {
    const campo = String(problema.path[0] ?? "formulario");
    errores[campo] ??= campo === "formulario" ? "Envía únicamente los campos del formulario." : problema.message;
  }
  return errores;
}

export function validarId(texto: string): number {
  if (!/^\d+$/.test(texto) || Number(texto) < 1) throw new Error("ID_INVALIDO");
  return Number(texto);
}