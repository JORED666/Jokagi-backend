# Jokagi Backend

API REST de **AgendaEstética JOKAGI**: el sistema de citas del salón para clientes, estilistas y administradores.

- **Front:** [Jokagi-front](https://github.com/ivanGG23/Jokagi-front) (Next.js). Le habla a esta API en `http://localhost:4000/api`.
- **Base de datos:** PostgreSQL en Supabase. **Solo el backend se conecta a ella**; el front nunca.
- **Tecnologías:** Node.js 22, Express 5 y TypeScript.

## Cómo correrlo

```bash
npm install
cp .env.example .env    # y llenar los valores (pedirlos al equipo, nunca por el chat del grupo)
npm run dev             # http://localhost:4000/api/salud
```

| Script | Para qué |
|---|---|
| `npm run dev` | Servidor en desarrollo; se reinicia solo al guardar |
| `npm run typecheck` | Revisa los tipos sin compilar |
| `npm run build` | Compila a `dist/` |
| `npm start` | Corre lo compilado (producción) |

## Arquitectura: por capas y por módulos

Cada petición pasa por 4 capas, y cada una hace **una sola cosa**:

```
routes  →  controller  →  service  →  repository  →  PostgreSQL
```

| Capa | Archivo | Qué hace | Qué NO hace |
|---|---|---|---|
| **routes** | `citas.routes.ts` | Une cada URL con su controller y sus protecciones (sesión, rol) | Lógica |
| **controller** | `citas.controller.ts` | Lee la petición (`params`, `query`, `body`), la valida y responde JSON | Reglas de negocio ni SQL |
| **service** | `citas.service.ts` | Las reglas del negocio ("solo se confirma una cita pendiente") | Nada de HTTP ni SQL |
| **repository** | `citas.repository.ts` | Solo consultas SQL | Reglas |

Así, si cambia la base de datos solo se toca el repository, y si cambia una regla solo se toca el service.

## Estructura

```
src/
├── modules/                 un módulo por tema, igual que en el front
│   ├── auth/                registro e inicio de sesión
│   ├── usuarios/            administración de usuarios (admin)
│   ├── servicios/           catálogo de servicios
│   ├── disponibilidad/      bloques de horario de las estilistas
│   └── citas/               agendar, cancelar, confirmar y completar
├── shared/
│   ├── errores.ts           ErrorApi y el manejador de errores
│   └── middlewares/         sesión (token) y permisos por rol
├── app.ts                   arma Express: middlewares, rutas y errores
└── server.ts                enciende el servidor
supabase/
└── migrations/              SQL de la base de datos, en orden de fecha
```

Cada módulo tiene sus archivos con el mismo nombre al inicio:

```
modules/citas/
├── citas.routes.ts
├── citas.controller.ts
├── citas.service.ts
├── citas.repository.ts
└── citas.schemas.ts         validación de lo que llega (body, query)
```

## Reglas del equipo

- **Imports con `.ts`.** Los de nuestros archivos llevan la extensión: `import { app } from "./app.ts"`. Al compilar se cambian a `.js` solos.
- **Formato de error.** Cuando algo falla, la API **siempre** responde así, porque el front lo espera:
  ```json
  { "error": "Mensaje para mostrar", "errores": { "correo": "Ese correo ya está registrado" } }
  ```
  En el código basta con `throw new ErrorApi("Mensaje", 404)`; el manejador de `shared/errores.ts` arma la respuesta.
- **Mismos nombres que la BD.** Las respuestas usan los nombres de las columnas (`id_servicio`, `nombre_servicio`, `hora_inicio`...), igual que los tipos del front.
- **Fechas y horas como texto.** Fechas `"2026-12-03"` y horas `"10:00:00"`, sin convertir de zona horaria.
- **El `.env` nunca se sube.** Si se agrega una variable nueva, se agrega también, vacía, a `.env.example`.
- **Migraciones.** Una migración ya aplicada no se edita: los cambios van en un archivo nuevo con fecha más reciente.

## Flujo de trabajo con Git

- `main`: versión estable para entregar.
- `develop`: donde se junta el trabajo de todos.
- `Edy_dev`, `Karo_dev`, `Ivan_dev`: rama de cada quien.

```bash
git checkout Tu_dev
git pull origin develop       # antes de empezar, traer lo último
# ... trabajar ...
npm run typecheck             # sin errores antes de subir
git add <archivos>
git commit -m "feat(citas): ..."
git push origin Tu_dev        # luego, Pull Request: Tu_dev -> develop
```

## Endpoints planeados

Salen de los `TODO backend:` del front.

| Método | Ruta | Quién | Para qué |
|---|---|---|---|
| GET | `/api/salud` | todos | Saber si la API está viva ✅ |
| POST | `/api/auth/registro` | público | Crear cuenta de cliente ✅ |
| POST | `/api/auth/login` | público | Iniciar sesión (devuelve token) ✅ |
| GET | `/api/servicios` | todos | Catálogo (`?incluirInactivos=true` solo admin) |
| POST · PUT | `/api/servicios` · `/api/servicios/:id` | admin | Crear y editar servicios |
| GET | `/api/estilistas` | todos | Lista de estilistas |
| GET | `/api/disponibilidad` | todos | Bloques (`?estilista=` `&fecha=`) |
| POST | `/api/disponibilidad` | estilista | Crear varios bloques a la vez |
| DELETE | `/api/disponibilidad/:id` | estilista | Borrar un bloque libre |
| GET | `/api/citas/mias` | cliente | Mis citas |
| GET | `/api/citas` | estilista, admin | Agenda (`?estilista=` `&fecha=`) |
| POST | `/api/citas` | cliente, admin | Agendar (usa `agendar_cita()` de la BD) |
| PATCH | `/api/citas/:id` | según el rol | Confirmar, completar o cancelar |
| GET · POST · PUT | `/api/usuarios` · `/api/usuarios/:id` | admin | Administrar usuarios |

## Registro de clientes

`POST /api/auth/registro`, con `Content-Type: application/json`:

```json
{
  "nombre": "Mariana Ruiz",
  "correo": "mariana@correo.com",
  "telefono": "5549201834",
  "password": "MiClave123",
  "confirmar": "MiClave123"
}
```

- Nombre: de 2 a 100 caracteres, sin espacios en los extremos.
- Correo: válido, hasta 150 caracteres (límite actual de la BD); se guarda en minúsculas y sin espacios en los extremos.
- Teléfono: exactamente 10 dígitos, sin prefijo de país.
- Contraseña: mínimo 8 caracteres, con letras y números, y máximo 72 bytes UTF-8 para evitar truncamiento en bcrypt. No se recorta ni se normaliza.
- Confirmación: obligatoria e idéntica a la contraseña.
- Se rechazan campos adicionales. El backend asigna el rol `cliente` consultando `rol.nombre_rol`; nunca acepta un rol enviado por el navegador.

Respuesta `201`:

```json
{
  "mensaje": "Tu cuenta se creó correctamente",
  "usuario": {
    "id_usuario": 7,
    "nombre": "Mariana Ruiz",
    "correo": "mariana@correo.com",
    "telefono": "5549201834",
    "rol": "cliente"
  }
}
```

Los datos inválidos producen `400` con errores por campo y el correo duplicado produce `409`. La contraseña se guarda como hash bcrypt con costo 12; la API no devuelve contraseñas, hashes ni un token. Después del registro, el frontend puede dirigir al login.

Requiere las tablas `usuario` y `rol`, el rol `cliente` y la restricción `usuario_correo_key` del esquema inicial. No aplica migraciones automáticamente. El formulario del frontend debe enviar los campos del contrato anterior y respetar el límite de 150 caracteres del correo.

## Inicio de sesión

Antes de arrancar el servidor, configura `JWT_SECRET` en tu `.env`: es obligatorio y debe tener al menos 32 bytes. Genera un secreto aleatorio localmente y copia el resultado en esa variable; no lo compartas ni lo subas a GitHub:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

`POST /api/auth/login`, con `Content-Type: application/json`:

```json
{
  "correo": "mariana@correo.com",
  "password": "MiClave123"
}
```

El correo se convierte a minúsculas y se recortan sus espacios exteriores (máximo 150 caracteres). La contraseña no se modifica: debe estar presente y no superar 72 bytes UTF-8. No se vuelven a exigir las reglas de creación. Solo se aceptan esos dos campos.

Respuesta `200`:

```json
{
  "token": "<JWT firmado>",
  "usuario": {
    "id_usuario": 7,
    "nombre": "Mariana Ruiz",
    "correo": "mariana@correo.com",
    "telefono": "5549201834",
    "rol": "cliente",
    "especialidad": null
  }
}
```

Admite `cliente`, `estilista` y `administrador`, según el rol guardado en la BD. Consulta las tablas `usuario`, `rol` y `estilista` del esquema inicial. La respuesta lleva `Cache-Control: no-store` y nunca incluye la contraseña ni su hash.

Datos inválidos producen `400` con errores por campo. Un correo inexistente o una contraseña incorrecta producen el mismo `401`:

```json
{ "error": "Correo o contraseña incorrectos" }
```

Si hay cuentas cuyos correos solo difieren en mayúsculas, el login se rechaza para evitar elegir una cuenta arbitrariamente; el equipo debe corregir esos duplicados.

El JWT se firma con `jose` y HS256. Contiene `sub` (identificador de usuario como texto), `rol`, `iat`, `exp`, `iss: jokagi-backend` y `aud: jokagi-frontend`; vence a las dos horas. El cliente lo podrá enviar como `Authorization: Bearer <token>`. Este cambio emite el token; la verificación del token y los permisos en rutas protegidas corresponden a los middlewares pendientes. No incluye renovación de sesión ni recuperación de contraseña.

La conexión del formulario de login se implementa en el frontend. No es necesario modificar la BD para este endpoint.

### Verificación

```bash
npm run typecheck
npm test
npm run build
```

Las pruebas usan repositorios sustitutos y un servidor HTTP local temporal. No cargan `.env` ni crean usuarios en Supabase. Comprueban registro, validación, normalización, hashes, correo duplicado, JSON malformado, login con los tres roles, credenciales incorrectas, respuesta del router real, firma y expiración del JWT y configuración del secreto.

## Preparación de imágenes de servicios

La API admite imágenes al crear y editar servicios. Requiere la columna de imagen y el bucket descritos a continuación. El formulario del administrador se conecta desde el frontend.

Una sola persona del equipo debe realizar estos pasos en el mismo proyecto Supabase al que apunta el backend:

1. `supabase/migrations/20261129000100_agregar_imagen_servicio.sql`: agrega `public.servicio.imagen_path`, de tipo `text`, opcional. Los servicios existentes quedan sin imagen y mantienen sus datos.
2. En **Storage**, crear manualmente el bucket `servicios`, con **Public bucket** activado. Configurar y guardar el límite de 5242880 bytes (5 MiB) y los tipos permitidos `image/jpeg`, `image/png` e `image/webp` desde las opciones del bucket. No crear políticas que permitan cargar archivos a visitantes.
3. `supabase/verificar_imagenes_servicios.sql`: consulta la columna, la configuración del bucket y las políticas de Storage; no modifica datos.

La migración de `imagen_path` se revisa y autoriza antes de ejecutarla en el SQL Editor. Tiene su propia transacción; si falla, revisar el error antes de continuar. No repetir una migración que ya terminó correctamente. Si la columna ya existe, se detiene para no sobrescribirla. Si el bucket ya existe, verificar su configuración antes de hacer cambios. Los archivos se guardan en Git, pero guardarlos o descargarlos no ejecuta el SQL; coordinar su aplicación con el equipo. Después de aplicar una migración no se edita: los ajustes posteriores van en migraciones nuevas. El bucket se crea manualmente; no hay una migración para crearlo.

En `imagen_path` se guardará únicamente una ruta relativa al bucket, por ejemplo `cortes/corte-clasico.webp`. Si no hay imagen, se utiliza `NULL`; no se guardan contraseñas, URLs firmadas ni archivos binarios en esa columna.

El bucket permite lectura pública de las fotografías mediante su URL. La migración de `imagen_path` no crea políticas de escritura para visitantes ni usuarios de Supabase Auth. El backend usa una credencial exclusiva del servidor para cargar archivos, después de verificar el JWT de JOKAGI y el rol administrador. No se modifica `storage.objects` directamente para subir o borrar archivos; se utiliza el panel o la API de Storage.