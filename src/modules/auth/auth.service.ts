import { hash } from "bcryptjs";
import { ErrorApi } from "../../shared/errores.ts";
import { existeCorreo, insertarCliente } from "./auth.repository.ts";
import type { DatosRegistro } from "./auth.schemas.ts";

const repositorio = { existeCorreo, insertarCliente };

function correoDuplicado(): ErrorApi {
  return new ErrorApi("Ese correo ya está registrado", 409, { correo: "Ese correo ya está registrado" });
}

export function crearRegistroCliente(dependencias: typeof repositorio = repositorio) {
  return async (datos: DatosRegistro) => {
    if (await dependencias.existeCorreo(datos.correo)) throw correoDuplicado();

    const passwordHash = await hash(datos.password, 12);
    try {
      return await dependencias.insertarCliente({
        nombre: datos.nombre,
        correo: datos.correo,
        telefono: datos.telefono,
        password_hash: passwordHash,
      });
    } catch (error) {
      // La restricción UNIQUE también resuelve dos registros simultáneos del mismo correo.
      if (error instanceof Error && "code" in error && error.code === "23505"
        && "constraint" in error && error.constraint === "usuario_correo_key") {
        throw correoDuplicado();
      }
      throw error;
    }
  };
}

export const registrarCliente = crearRegistroCliente();
