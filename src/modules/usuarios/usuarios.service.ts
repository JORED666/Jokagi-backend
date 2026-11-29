// Capa service: reglas del negocio de los usuarios. No sabe nada de HTTP ni de SQL.
import { hash } from "bcryptjs";
import { ErrorApi } from "../../shared/errores.ts";
import * as repositorio from "./usuarios.repository.ts";
import type { DatosCrearUsuario, DatosEditarUsuario } from "./usuarios.schemas.ts";

function correoDuplicado(): ErrorApi {
  return new ErrorApi("Ya existe un usuario con ese correo", 409, { correo: "Ya existe un usuario con ese correo" });
}

/** La restricción UNIQUE también resuelve dos peticiones simultáneas con el mismo correo. */
function esCorreoUnico(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === "23505" &&
    "constraint" in error &&
    error.constraint === "usuario_correo_key"
  );
}

export function listarUsuarios() {
  // TODO auth: solo el administrador
  return repositorio.listar();
}

export async function crearUsuario(datos: DatosCrearUsuario) {
  if (await repositorio.existeCorreo(datos.correo)) throw correoDuplicado();
  const password_hash = await hash(datos.password, 12);
  try {
    return await repositorio.crear({
      nombre: datos.nombre,
      correo: datos.correo,
      telefono: datos.telefono,
      rol: datos.rol,
      especialidad: datos.rol === "estilista" ? (datos.especialidad ?? null) : null,
      password_hash,
    });
  } catch (error) {
    if (esCorreoUnico(error)) throw correoDuplicado();
    throw error;
  }
}

export async function actualizarUsuario(id: number, datos: DatosEditarUsuario) {
  const actual = await repositorio.buscarPorId(id);
  if (!actual) throw new ErrorApi("El usuario no existe", 404);
  // Cambiar de rol implica mover datos entre tablas y puede afectar citas: no se permite.
  if (datos.rol !== actual.rol) {
    throw new ErrorApi("No se puede cambiar el rol de una cuenta existente", 400, {
      rol: "No se puede cambiar el rol de una cuenta existente",
    });
  }
  if (await repositorio.existeCorreo(datos.correo, id)) throw correoDuplicado();
  try {
    const usuario = await repositorio.actualizar(
      id,
      {
        nombre: datos.nombre,
        correo: datos.correo,
        telefono: datos.telefono,
        especialidad: actual.rol === "estilista" ? (datos.especialidad ?? null) : null,
      },
      actual.rol === "estilista",
    );
    return usuario as NonNullable<typeof usuario>;
  } catch (error) {
    if (esCorreoUnico(error)) throw correoDuplicado();
    throw error;
  }
}