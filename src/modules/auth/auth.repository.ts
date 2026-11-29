import { db } from "../../shared/db.ts";

export type Rol = "cliente" | "estilista" | "administrador";

export interface UsuarioLogin {
  id_usuario: number;
  nombre: string;
  correo: string;
  telefono: string;
  rol: Rol;
  especialidad: string | null;
  password_hash: string;
}

export async function buscarUsuarioPorCorreo(correo: string): Promise<UsuarioLogin | null> {
  const { rows } = await db.query<UsuarioLogin>(
    `SELECT u.id_usuario, u.nombre, u.correo, u.telefono, u.password_hash,
            r.nombre_rol AS rol, e.especialidad
     FROM usuario u
     JOIN rol r ON r.id_rol = u.id_rol
     LEFT JOIN estilista e ON e.id_estilista = u.id_usuario
     WHERE lower(u.correo) = $1`,
    [correo],
  );
  // No elegir arbitrariamente una cuenta si existen correos que solo difieren en mayúsculas.
  return rows.length === 1 ? rows[0] : null;
}

export interface ClienteRegistrado {
  id_usuario: number;
  nombre: string;
  correo: string;
  telefono: string;
  rol: "cliente";
}

export interface NuevoCliente {
  nombre: string;
  correo: string;
  telefono: string;
  password_hash: string;
}

export async function existeCorreo(correo: string): Promise<boolean> {
  const { rows } = await db.query<{ existe: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM usuario WHERE lower(correo) = $1) AS existe",
    [correo],
  );
  return rows[0].existe;
}

export async function insertarCliente(datos: NuevoCliente): Promise<ClienteRegistrado> {
  const { rows } = await db.query<ClienteRegistrado>(
    `INSERT INTO usuario (nombre, correo, telefono, password_hash, id_rol)
     SELECT $1, $2, $3, $4, id_rol FROM rol WHERE nombre_rol = 'cliente'
     RETURNING id_usuario, nombre, correo, telefono, 'cliente'::text AS rol`,
    [datos.nombre, datos.correo, datos.telefono, datos.password_hash],
  );
  if (!rows[0]) throw new Error("No está configurado el rol cliente en la base de datos");
  return rows[0];
}
