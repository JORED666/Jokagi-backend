import { compare, hash } from "bcryptjs";
import { ErrorApi } from "../../shared/errores.ts";
import { buscarUsuarioPorCorreo, existeCorreo, insertarCliente } from "./auth.repository.ts";
import type { DatosLogin, DatosRegistro } from "./auth.schemas.ts";
import { firmarToken } from "./auth.token.ts";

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

// Comparar también cuando no existe la cuenta reduce diferencias de tiempo entre errores.
const hashInexistente = "$2b$12$x1.p62aQK4PySCFx8M2i3eOi5WCpMHqEB6XHOxS2HkSMJG7qA4y6e";
const dependenciasLogin = { buscarUsuarioPorCorreo, firmarToken };

export function crearInicioSesion(dependencias: typeof dependenciasLogin = dependenciasLogin) {
  return async (datos: DatosLogin) => {
    const cuenta = await dependencias.buscarUsuarioPorCorreo(datos.correo);
    const coincide = await compare(datos.password, cuenta?.password_hash ?? hashInexistente);
    if (!cuenta || !coincide || !["cliente", "estilista", "administrador"].includes(cuenta.rol)) {
      throw new ErrorApi("Correo o contraseña incorrectos", 401);
    }

    // Lista explícita: nunca devolver el hash ni otros campos internos de la consulta.
    const usuario = {
      id_usuario: cuenta.id_usuario,
      nombre: cuenta.nombre,
      correo: cuenta.correo,
      telefono: cuenta.telefono,
      rol: cuenta.rol,
      especialidad: cuenta.especialidad,
    };
    const token = await dependencias.firmarToken(usuario);
    return { token, usuario };
  };
}

export const iniciarSesion = crearInicioSesion();
