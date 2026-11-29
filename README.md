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
| POST | `/api/auth/login` | público | Iniciar sesión (devuelve token) |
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

Requiere las tablas `usuario` y `rol`, el rol `cliente` y la restricción `usuario_correo_key` del esquema inicial. No aplica migraciones automáticamente. El formulario actual del frontend todavía debe conectarse a este endpoint; su límite de correo de 254 caracteres debe alinearse con los 150 de la BD.

### Verificación

```bash
npm run typecheck
npm test
npm run build
```

Las pruebas usan repositorios sustitutos y un servidor HTTP local temporal. No cargan `.env` ni crean usuarios en Supabase. Comprueban validación, normalización, hash verificable, correo duplicado (incluido el conflicto al insertar), respuestas HTTP y JSON malformado.
