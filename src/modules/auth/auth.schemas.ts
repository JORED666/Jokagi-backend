import { z } from "zod";

export const registroSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe tu nombre completo.").max(100, "Usa un máximo de 100 caracteres."),
  correo: z.string().trim().toLowerCase().max(150, "Usa un máximo de 150 caracteres.").regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Escribe un correo electrónico válido."),
  telefono: z.string().regex(/^\d{10}$/, "Escribe los 10 dígitos de tu teléfono."),
  password: z.string().min(8, "Usa al menos 8 caracteres, con letras y números.")
    .refine((valor) => /[a-záéíóúüñ]/i.test(valor) && /\d/.test(valor), "Usa al menos 8 caracteres, con letras y números.")
    .refine((valor) => Buffer.byteLength(valor, "utf8") <= 72, "La contraseña no puede superar 72 bytes."),
  confirmar: z.string().min(1, "Confirma tu contraseña."),
}).strict().refine((datos) => datos.password === datos.confirmar, {
  message: "Las contraseñas no coinciden.",
  path: ["confirmar"],
});

export type DatosRegistro = z.infer<typeof registroSchema>;

export const loginSchema = z.object({
  correo: z.string().trim().toLowerCase().max(150, "Usa un máximo de 150 caracteres.")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Escribe un correo electrónico válido."),
  // El login no vuelve a exigir las reglas de creación de una contraseña.
  password: z.string().min(1, "Escribe tu contraseña.")
    .refine((valor) => Buffer.byteLength(valor, "utf8") <= 72, "La contraseña no puede superar 72 bytes."),
}).strict();

export type DatosLogin = z.infer<typeof loginSchema>;
