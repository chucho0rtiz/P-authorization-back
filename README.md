# authorization — microservicio de autenticación

Diseñé este servicio siguiendo **Clean Architecture**, deliberadamente distinta de la
arquitectura por capas del microservicio hermano (`tickets-back`) — quería que la prueba
mostrara criterio para elegir el estilo arquitectónico según el tamaño y la responsabilidad
real del servicio: este es pequeño y con una sola responsabilidad (autenticar y emitir JWT),
así que el valor de Clean Architecture está en aislar la lógica de negocio (¿cómo se valida un
login?) de los detalles de infraestructura (¿corre en Express o en Lambda? ¿la base es Postgres
o cualquier otra?), no en la cantidad de código.

## Arquitectura

```
src/
├── core/                    # Contratos e independencia de infraestructura
│   ├── entities.ts          #   UserCredentials, AuthResult
│   └── repositories.ts      #   Interfaces: UserRepository, TokenService
├── use-cases/                # Lógica de negocio pura, sin conocer Express ni Lambda ni SQL
│   └── login.use-case.ts     #   LoginUseCase: valida credenciales, arma el JWT
└── adapters/                 # Implementaciones concretas de los contratos de core/
    ├── database.adapter.ts   #   PostgreSQLUserRepository (implementa UserRepository)
    ├── jwt.adapter.ts        #   JwtTokenService (implementa TokenService)
    ├── express.adapter.ts    #   Servidor HTTP para correr localmente
    └── lambda.adapter.ts     #   Handler para AWS Lambda (API Gateway HTTP API v2)
```

La dirección de dependencia va **de afuera hacia adentro**: `adapters` conoce e implementa las
interfaces de `core`; `use-cases` solo conoce `core` (nunca un adapter concreto); `core` no
depende de nada. Esto es lo que permite que el mismo `LoginUseCase` corra sin cambios detrás de
un servidor Express local o de una Lambda — el único punto que cambia es qué adapter se
inyecta (`express.adapter.ts` vs `lambda.adapter.ts`), ambos construyen el mismo
`LoginUseCase` con el mismo `PostgreSQLUserRepository` y `JwtTokenService`.

## Microservicio

Este proyecto **es uno de los dos microservicios** del sistema (ver diagrama de la raíz más
abajo): resuelve exclusivamente autenticación/autorización — login, emisión y verificación de
JWT, cálculo de permisos por rol. No conoce tickets, clientes ni comentarios; esa lógica vive en
el microservicio hermano `tickets-back`, que confía en los JWT que este servicio firma
(comparten el mismo `JWT_SECRET`, verificado localmente por cada uno, sin llamada de red entre
ambos).

## Tecnologías

- **Node.js 20 + TypeScript**
- **Express** — servidor HTTP para desarrollo/ejecución local (`npm start`, puerto 3001)
- **AWS Lambda + API Gateway (HTTP API, payload v2)** — despliegue serverless vía Serverless
  Framework (`serverless.yml`)
- **PostgreSQL** (Supabase, a través del *connection pooler* — ver nota de despliegue abajo)
- **JWT** (HS256) para el token de sesión

## Librerías externas agregadas (no nativas de Node/Express) y para qué

| Librería | Uso |
|---|---|
| `express` | Framework HTTP para el modo servidor local |
| `jsonwebtoken` | Firmar y verificar los JWT de sesión |
| `bcryptjs` | Comparar la contraseña recibida contra el hash almacenado (compatible con los hashes `bcrypt`/Blowfish que genera `pgcrypto` en la base) |
| `pg` | Cliente PostgreSQL (consultas parametrizadas directas, sin ORM) |
| `dotenv` | Cargar `DB_*`/`JWT_*` desde `.env` en desarrollo local |
| `typescript`, `@types/*` (dev) | Tipado estático |

## Estructura del monorepo (dónde está este proyecto)

```
system_tickets/
├── backEnd/
│   ├── authorization/        ← ESTE PROYECTO (microservicio de autenticación)
│   └── tickets-back/         (microservicio de negocio — tickets, comentarios, métricas)
├── frontEnd/
    ├── authorization-front/  (micro-frontend de login)
    └── tickets-front/        (micro-frontend principal)
```

## Ejecución local

```bash
npm install
npm run build
npm start        # http://localhost:3001
```

Variables de entorno: ver `.env.example`.

## Despliegue en AWS

```bash
npm run build
set -a && source .env && set +a
npx serverless@3 deploy --stage dev
```

## Herramientas de IA utilizadas

Usé **Claude Code** (Anthropic) como asistente para: el despliegue real a AWS (Lambda + API
Gateway) y la depuración de `serverless.yml` hasta dejarlo funcionando end-to-end contra la base
de datos real (incluyendo el diagnóstico del problema de conectividad IPv6/IPv4 con Supabase),
y para revisar/corregir la especificación OpenAPI (`swagger.yaml`) de este servicio.
