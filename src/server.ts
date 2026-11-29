// Punto de entrada: enciende el servidor.
import { app } from "./app.ts";

const PUERTO = 4000;
app.listen(PUERTO, () => console.log(`API en http://localhost:${PUERTO}/api`));
