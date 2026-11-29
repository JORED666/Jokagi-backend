-- JOKAGI: ruta de la fotografía de cada servicio dentro del bucket servicios.
-- Aplicar una sola vez, después del esquema inicial. El bucket se crea manualmente.
-- Los servicios existentes conservan sus datos y quedan con imagen_path = NULL.
-- No editar este archivo después de aplicarlo: cualquier cambio va en otra migración.

BEGIN;

ALTER TABLE public.servicio
  ADD COLUMN imagen_path TEXT;

COMMENT ON COLUMN public.servicio.imagen_path IS
  'Ruta relativa del objeto en el bucket servicios; NULL cuando no hay imagen. No guardar URLs ni archivos binarios.';

COMMIT;
