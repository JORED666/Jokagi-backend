// Lee las variables del archivo .env y avisa si falta alguna obligatoria.
function obligatoria(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable ${nombre} en el archivo .env (revisa .env.example)`);
  return valor;
}

export const config = {
  puerto: Number(process.env.PUERTO ?? 4000),
  databaseUrl: obligatoria("DATABASE_URL"),
  // Direcciones del front que pueden usar la API, separadas por coma
  corsOrigin: (process.env.CORS_ORIGIN ?? "http://localhost:3000").split(",").map((o) => o.trim()),
};
