# TurnoFlow — SaaS de Gestión de Turnos, Clientes y Cobros

Plataforma **Full Stack SaaS multi-rubro** pensada para profesionales independientes y pequeños negocios (consultorios, estudios, peluquerías, entrenadores, centros de estética) que necesitan centralizar su agenda, ofrecer reservas online 24/7 y controlar sus ingresos.

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma)
![Vitest](https://img.shields.io/badge/Vitest-Tested-6E9F18?logo=vitest&logoColor=white)

---

## Funcionalidades principales

- **Autenticación y Multi-tenancy real:** Registro e inicio de sesión con contraseñas hasheadas (`bcryptjs`) y sesiones JWT en cookies `HttpOnly` (`jose`). Cada negocio opera aislado con su propio catálogo, clientes y agenda.
- **Página pública de reservas (`/book/[slug]`):** Cada negocio obtiene una URL propia donde sus clientes eligen servicio, fecha y horario disponible en tiempo real.
- **Motor anti-superposiciones:** Cálculo dinámico de franjas horarias según jornada laboral, días hábiles, duración exacta del servicio y turnos ya agendados.
- **Panel de control con métricas:** KPIs de ingresos cobrados, saldo pendiente de cobro, próximos turnos y facturación desglosada por servicio.
- **Gestión integral de Turnos, Cobros, Servicios y Clientes:** Filtros por estado y pago, registro de cobros en 1 clic, activación/pausa de servicios y directorio buscable de clientes.
- **Calidad e Integración Continua:** Validación estricta con Zod, tests unitarios con Vitest y pipeline CI en GitHub Actions.

---

## Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Framework Full Stack | Next.js 15 (App Router + Route Handlers) |
| Lenguaje | TypeScript (modo estricto) |
| Estilos & UI | Tailwind CSS v4 + Lucide Icons |
| Base de datos & ORM | Prisma ORM (SQLite en local · listo para PostgreSQL en producción) |
| Autenticación & Validación | `jose` (JWT HttpOnly) + `bcryptjs` + `zod` |
| Testing & CI | Vitest + GitHub Actions |

---

## Cuenta Demo incluida

El script de seed precarga un negocio de ejemplo (**Estudio Aura**) con servicios, clientes y turnos históricos/actuales:

- **Panel Admin (`/login`):** `demo@turnoflow.app` / `demo1234` *(también disponible con botón de acceso rápido en `/login`)*
- **Página pública de reservas:** `/book/estudio-aura`

---

## Cómo correrlo en local

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar variables de entorno
cp .env.example .env

# 3. Generar cliente de Prisma, crear base de datos y cargar datos demo
npx prisma generate
npm run db:push
npm run db:seed

# 4. Levantar servidor de desarrollo
npm run dev
```

Abrí `http://localhost:3000` en tu navegador.

### Scripts disponibles

- `npm run dev` — Servidor de desarrollo
- `npm run build` — Build de producción
- `npm run typecheck` — Verificación de tipos TypeScript
- `npm test` — Tests unitarios con Vitest
- `npm run db:reset` — Reinicia la base local y vuelve a cargar datos demo

---

## Deploy a producción (Vercel + PostgreSQL)

1. Creá una base PostgreSQL gratuita en **Neon** o **Supabase**.
2. En `prisma/schema.prisma`, cambiá `provider = "sqlite"` por `provider = "postgresql"`.
3. Importá este repositorio en **Vercel** y configurá las variables de entorno `DATABASE_URL` y `JWT_SECRET`.
4. Ejecutá `npx prisma db push` contra la base de producción.

---

## Licencia

MIT
