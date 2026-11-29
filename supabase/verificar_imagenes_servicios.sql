-- Solo lectura: ejecutar después de aplicar la migración de imagen_path
-- y crear manualmente el bucket servicios desde el panel de Supabase.
-- Debe devolver imagen_path de tipo text, con is_nullable = YES.
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'servicio'
  AND column_name = 'imagen_path';

-- Debe devolver servicios, public = true, límite de 5242880 bytes y los tres MIME.
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'servicios';

-- La migración de imagen_path no crea políticas. Revisar también políticas generales existentes
-- si otros integrantes agregan permisos a storage.objects posteriormente.
SELECT policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'storage' AND tablename = 'objects';
