import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { config } from "./config.ts";
import { ErrorApi } from "./errores.ts";

export interface ImagenServicio {
  contenido: Buffer;
  mime: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
}

function clienteStorage() {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new ErrorApi("La carga de imágenes todavía no está configurada en el servidor", 503);
  }
  return createClient(config.supabaseUrl, config.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (url, opciones) => fetch(url, {
      ...opciones,
      signal: opciones?.signal
        ? AbortSignal.any([opciones.signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    }) },
  });
}

export function obtenerUrlImagen(ruta: string | null): string | null {
  if (!ruta || !config.supabaseUrl) return null;
  return `${config.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(config.storageBucket)}/${ruta.split("/").map(encodeURIComponent).join("/")}`;
}

export async function subirImagen(imagen: ImagenServicio): Promise<string> {
  const cliente = clienteStorage();
  const ruta = `${randomUUID()}.${imagen.extension}`;
  try {
    const { error } = await cliente.storage.from(config.storageBucket).upload(ruta, imagen.contenido, {
      contentType: imagen.mime, upsert: false, cacheControl: "31536000",
    });
    if (error) throw error;
    return ruta;
  } catch {
    throw new ErrorApi("No se pudo subir la imagen. Inténtalo nuevamente", 502);
  }
}

export async function eliminarImagen(ruta: string): Promise<void> {
  const cliente = clienteStorage();
  try {
    const { error } = await cliente.storage.from(config.storageBucket).remove([ruta]);
    if (error) throw error;
  } catch {
    throw new ErrorApi("No se pudo eliminar la imagen del almacenamiento", 502);
  }
}
