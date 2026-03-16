# Agent Test UI

Interfaz web para gestionar y ejecutar pruebas automatizadas sobre agentes de IA desplegados en n8n. Permite crear casos de prueba, agruparlos en suites, lanzar ejecuciones contra el agente real y ver los resultados con evaluaciones deterministas y por LLM.

## Requisitos previos

- Node.js 18+
- PostgreSQL (local para desarrollo, o un servicio como [Neon](https://neon.tech) para producción)

## Instalacion

```bash
git clone <repo-url>
cd agent-test-ui
npm install
```

## Configuracion

Copia el archivo `.env.example` o crea un `.env` en la raiz del proyecto:

```env
# Base de datos
DATABASE_URL="postgresql://postgres:password@localhost:5432/agent_test_ui"

# URL del webhook de n8n que ejecuta las pruebas
N8N_JIRA_TEST_RUNNER_URL="https://tu-n8n.com/webhook/jira-agent-test-runner"

# Autenticacion (obligatorio)
AUTH_USERNAME=admin
AUTH_PASSWORD=tu-contraseña
AUTH_SECRET=cadena-aleatoria-de-32-chars
```

Para generar `AUTH_SECRET`:

```bash
openssl rand -base64 32
```

## Base de datos

Crear la base de datos y aplicar las migraciones:

```bash
# Crear la DB (si no existe)
createdb agent_test_ui

# Aplicar migraciones
npx prisma migrate deploy

# (Opcional) Cargar datos de ejemplo
npx tsx prisma/seed.ts
```

## Desarrollo

```bash
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000). La app pedira usuario y contraseña (los que configuraste en `.env`).

## Secciones de la app

| Seccion | Que hace |
|---|---|
| **Resumen** | Dashboard con metricas generales |
| **Agentes** | CRUD de agentes. Cada agente apunta a un webhook de n8n |
| **Casos** | Crear/editar casos de prueba con payload de entrada y checks de evaluacion |
| **Suites** | Agrupar casos de prueba en suites reutilizables |
| **Runs** | Ejecutar suites contra un agente, ver historial y resultados detallados |

## Deploy en Vercel

1. Crea una base de datos PostgreSQL en [Neon](https://neon.tech) (free tier disponible)

2. Aplica las migraciones contra la DB de produccion:

   ```bash
   DATABASE_URL="postgresql://...tu-url-de-neon..." npx prisma migrate deploy
   ```

3. En Vercel, configura estas variables de entorno (Settings > Environment Variables):

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | Connection string de Neon |
   | `N8N_JIRA_TEST_RUNNER_URL` | URL del webhook de n8n |
   | `AUTH_USERNAME` | Usuario para el login |
   | `AUTH_PASSWORD` | Contraseña para el login |
   | `AUTH_SECRET` | `openssl rand -base64 32` |

4. Despliega. El build genera el Prisma Client automaticamente.

## Stack

- **Next.js 16** + React 19
- **Prisma 7** + PostgreSQL
- **Tailwind CSS 4**
- Autenticacion por cookie firmada (HMAC-SHA256), sin dependencias externas
