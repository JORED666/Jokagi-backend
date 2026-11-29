// Tipos del módulo de usuarios. Mismos nombres que las tablas usuario / rol / estilista
// y que el tipo Usuario del front (modules/usuarios/types.ts).
export type Rol = "cliente" | "estilista" | "administrador";

export interface Usuario {
  id_usuario: number;
  nombre: string;
  correo: string;
  telefono: string; // 10 dígitos
  rol: Rol;
  especialidad: string | null; // solo los estilistas la tienen
}

/** Lo que el repository necesita para crear una cuenta (la contraseña ya va cifrada). */
export interface NuevoUsuario {
  nombre: string;
  correo: string;
  telefono: string;
  rol: Rol;
  especialidad: string | null;
  password_hash: string;
}

/** Lo que se puede cambiar al editar. El rol y la contraseña no. */
export interface CambiosUsuario {
  nombre: string;
  correo: string;
  telefono: string;
  especialidad: string | null;
}