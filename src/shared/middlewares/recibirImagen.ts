import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { fileTypeFromBuffer } from "file-type";
import { ErrorApi } from "../errores.ts";
import type { ImagenServicio } from "../storage.ts";

declare module "express-serve-static-core" {
  interface Request { imagenServicio?: ImagenServicio; }
}

const recibir = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 8, parts: 9, fieldSize: 1024 },
}).single("imagen");

async function validarImagen(req: Request): Promise<void> {
  if (!req.file) return;
  let tipo;
  try { tipo = await fileTypeFromBuffer(req.file.buffer); } catch { /* Archivo incompleto. */ }
  if (!tipo || !["image/jpeg", "image/png", "image/webp"].includes(tipo.mime) || tipo.mime !== req.file.mimetype) {
    throw new ErrorApi("Selecciona una imagen JPEG, PNG o WebP válida", 400, { imagen: "El contenido no corresponde a una imagen permitida" });
  }
  req.imagenServicio = {
    contenido: req.file.buffer,
    mime: tipo.mime as ImagenServicio["mime"],
    extension: tipo.ext as ImagenServicio["extension"],
  };
}

// También admite JSON: multer solo procesa multipart/form-data.
export function recibirImagen(req: Request, res: Response, next: NextFunction) {
  recibir(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        const grande = error.code === "LIMIT_FILE_SIZE";
        const mensaje = grande ? "La imagen no puede superar 5 MiB" : "Envía un solo archivo en el campo imagen y los campos del servicio";
        next(new ErrorApi(mensaje, grande ? 413 : 400, { imagen: mensaje }));
      } else {
        next(new ErrorApi("No se pudo leer el formulario de imagen", 400));
      }
      return;
    }
    validarImagen(req).then(() => next(), next);
  });
}
