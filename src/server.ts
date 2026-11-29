// Punto de entrada: enciende el servidor.
import { app } from "./app.ts";
import { config } from "./shared/config.ts";

app.listen(config.puerto, () => console.log(`API en http://localhost:${config.puerto}/api`));
