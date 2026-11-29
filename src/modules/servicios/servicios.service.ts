// Capa service: las reglas del negocio de los servicios. No sabe nada de HTTP ni de SQL.
import { ErrorApi } from "../../shared/errores.ts";
import * as repositorio from "./servicios.repository.ts";
import type { DatosServicio, Servicio, ServicioRespuesta } from "./servicios.types.ts";
import { eliminarImagen, obtenerUrlImagen, subirImagen } from "../../shared/storage.ts";
import type { ImagenServicio } from "../../shared/storage.ts";

interface OpcionesListado {
  incluirInactivos: boolean;
  esAdmin: boolean;
}

/** Catálogo: por defecto solo los activos. Solo el administrador puede ver también los inactivos. */
export function crearGestionServicios(dependencias = { repositorio, eliminarImagen, obtenerUrlImagen, subirImagen }) {
  function respuesta(servicio: Servicio): ServicioRespuesta {
    const { imagen_path, ...datos } = servicio;
    return { ...datos, imagen_url: dependencias.obtenerUrlImagen(imagen_path) };
  }

  async function limpiarImagen(ruta: string | null) {
    if (!ruta) return;
    try { await dependencias.eliminarImagen(ruta); }
    catch {
      // El guardado ya terminó (o ya falló): no ocultar su resultado con un error de limpieza.
      console.warn("Imagen pendiente de limpieza en Storage:", ruta);
    }
  }

  async function asegurarNombreLibre(nombre: string, idActual?: number) {
    const existente = await dependencias.repositorio.buscarPorNombre(nombre);
    if (existente && existente.id_servicio !== idActual) {
      throw new ErrorApi("Ya existe un servicio con ese nombre", 409, { nombre_servicio: "Ya existe un servicio con ese nombre" });
    }
  }

  return {
    async listarServicios({ incluirInactivos, esAdmin }: OpcionesListado) {
      return (await dependencias.repositorio.listar(incluirInactivos && esAdmin)).map(respuesta);
    },

    async crearServicio(datos: DatosServicio, imagen?: ImagenServicio) {
      await asegurarNombreLibre(datos.nombre_servicio);
      const ruta = imagen ? await dependencias.subirImagen(imagen) : null;
      let servicio;
      try { servicio = await dependencias.repositorio.crear(datos, ruta); }
      catch (error) { await limpiarImagen(ruta); throw error; }
      return respuesta(servicio);
    },

    async actualizarServicio(id: number, datos: DatosServicio, opciones: { imagen?: ImagenServicio; eliminar?: boolean } = {}) {
      if (opciones.imagen && opciones.eliminar) throw new ErrorApi("No puedes subir y eliminar una imagen a la vez", 400);
      const anterior = await dependencias.repositorio.buscarPorId(id);
      if (!anterior) throw new ErrorApi("El servicio no existe", 404);
      await asegurarNombreLibre(datos.nombre_servicio, id);
      const nueva = opciones.imagen ? await dependencias.subirImagen(opciones.imagen) : null;
      const cambiaImagen = Boolean(opciones.imagen || opciones.eliminar);
      let actualizado;
      try {
        actualizado = await dependencias.repositorio.actualizar(id, datos, cambiaImagen
          ? { anterior: anterior.imagen_path, nueva } : undefined);
        if (!actualizado) {
          const existe = await dependencias.repositorio.buscarPorId(id);
          if (!existe) throw new ErrorApi("El servicio no existe", 404);
          throw new ErrorApi("La imagen del servicio cambió. Recarga e inténtalo nuevamente", 409);
        }
      } catch (error) { await limpiarImagen(nueva); throw error; }
      if (cambiaImagen && anterior.imagen_path !== nueva) await limpiarImagen(anterior.imagen_path);
      return respuesta(actualizado);
    },
  };
}

export const { listarServicios, crearServicio, actualizarServicio } = crearGestionServicios();
