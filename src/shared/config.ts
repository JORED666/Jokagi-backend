// Lee las variables del archivo .env y avisa si falta alguna obligatoria.
function obligatoria(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable ${nombre} en el archivo .env (revisa .env.example)`);
  return valor;
}

const jwtSecret = obligatoria("JWT_SECRET");
if (Buffer.byteLength(jwtSecret, "utf8") < 32 || !jwtSecret.trim()) {
  throw new Error("JWT_SECRET debe contener al menos 32 bytes y ser un secreto aleatorio (revisa .env.example)");
}

export const config = {
  // Los hostings (Railway, Render...) asignan el puerto en PORT; en tu compu se usa PUERTO o 4000
  puerto: Number(process.env.PORT ?? process.env.PUERTO ?? 4000),
  databaseUrl: obligatoria("DATABASE_URL"),
  jwtSecret,
  // Storage se inicializa al subir una imagen; el resto de la API puede funcionar sin estas variables.
  supabaseUrl: process.env.SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "",
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY?.trim() ?? "",
  storageBucket: process.env.SUPABASE_STORAGE_BUCKET?.trim() || "servicios",
  // Direcciones del front que pueden usar la API, separadas por coma
  corsOrigin: (process.env.CORS_ORIGIN ?? "http://localhost:3000").split(",").map((o) => o.trim()),
};