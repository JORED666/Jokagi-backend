// Capa repository: SOLO consultas SQL (tablas usuario, rol y estilista).
import { db } from "../../shared/db.ts";
import type { CambiosUsuario, NuevoUsuario, Usuario } from "./usuarios.types.ts";

// Nunca se selecciona password_hash: la contraseña no sale de la base.
const SELECT_USUARIO = `
  SELECT u.id_usuario, u.nombre, u.correo, u.telefono, r.nombre_rol AS rol, e.especialidad
    FROM usuario u
    JOIN rol r ON r.id_rol = u.id_rol
    LEFT JOIN estilista e ON e.id_estilista = u.id_usuario`;

export async function listar(): Promise<Usuario[]> {
  const { rows } = await db.query<Usuario>(`${SELECT_USUARIO} ORDER BY u.nombre`);
  return rows;
}

export async function buscarPorId(id: number): Promise<Usuario | undefined> {
  const { rows } = await db.query<Usuario>(`${SELECT_USUARIO} WHERE u.id_usuario = $1`, [id]);
  return rows[0];
}

export async function existeCorreo(correo: string, exceptoId?: number): Promise<boolean> {
  const { rows } = await db.query<{ existe: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM usuario WHERE lower(correo) = $1 AND id_usuario <> $2) AS existe",
    [correo, exceptoId ?? 0],
  );
  return rows[0].existe;
}

/** Crea el usuario y, si es estilista, su fila en estilista. Las dos cosas juntas o ninguna. */
export async function crear(d: NuevoUsuario): Promise<Usuario> {
  const cliente = await db.connect();
  try {
    await cliente.query("BEGIN");
    const { rows } = await cliente.query<{ id_usuario: number }>(
      `INSERT INTO usuario (nombre, correo, telefono, password_hash, id_rol)
       SELECT $1, $2, $3, $4, id_rol FROM rol WHERE nombre_rol = $5
       RETURNING id_usuario`,
      [d.nombre, d.correo, d.telefono, d.password_hash, d.rol],
    );
    if (!rows[0]) throw new Error(`No está configurado el rol ${d.rol} en la base de datos`);
    if (d.rol === "estilista") {
      await cliente.query("INSERT INTO estilista (id_estilista, especialidad) VALUES ($1, $2)", [
        rows[0].id_usuario,
        d.especialidad,
      ]);
    }
    await cliente.query("COMMIT");
    return (await buscarPorId(rows[0].id_usuario)) as Usuario;
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}

/** Actualiza los datos y, si es estilista, su especialidad. */
export async function actualizar(id: number, c: CambiosUsuario, esEstilista: boolean): Promise<Usuario | undefined> {
  const cliente = await db.connect();
  try {
    await cliente.query("BEGIN");
    await cliente.query("UPDATE usuario SET nombre = $2, correo = $3, telefono = $4 WHERE id_usuario = $1", [
      id,
      c.nombre,
      c.correo,
      c.telefono,
    ]);
    if (esEstilista) {
      await cliente.query("UPDATE estilista SET especialidad = $2 WHERE id_estilista = $1", [id, c.especialidad]);
    }
    await cliente.query("COMMIT");
    return await buscarPorId(id);
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}