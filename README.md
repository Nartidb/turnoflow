# TurnoFlow — SaaS de Gestión de Turnos, Clientes y Cobros

Plataforma **Full Stack SaaS multi-rubro** pensada para profesionales independientes y pequeños negocios (consultorios, estudios, peluquerías, entrenadores, centros de estética) que necesitan centralizar su agenda, ofrecer reservas online 24/7 y controlar sus ingresos.

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-9_Tests-6E9F18?logo=vitest&logoColor=white)

### 🚀 Demo en vivo (Producción)

- **Landing:** https://turnoflow-umber.vercel.app
- **Panel de Administración (acceso en 1 clic con cuenta Demo):** https://turnoflow-umber.vercel.app/login
- **Página pública de reservas (Estudio Aura):** https://turnoflow-umber.vercel.app/book/estudio-aura

---

## Funcionalidades principales

- **Autenticación y Multi-tenancy real:** Registro e inicio de sesión con contraseñas hasheadas (`bcryptjs`) y sesiones JWT en cookies `HttpOnly` (`jose`). Cada negocio opera aislado con su propio catálogo, clientes, zona horaria y agenda.
- **Página pública de reservas (`/book/[slug]`):** Cada negocio obtiene una URL propia (y editable) con tira interactiva de 14 días, días cerrados señalizados y horarios libres calculados en tiempo real.
- **Motor anti-superposiciones con soporte de zonas horarias:** Cálculo exacto en UTC a partir de la zona horaria del negocio, jornada laboral, días hábiles, duración del servicio y turnos ya agendados.
- **Panel de control con métricas por período:** KPIs de ingresos cobrados, saldo pendiente, próximos turnos y facturación por servicio filtrables por *Este mes*, *Mes anterior* o *Todo el historial*.
- **Gestión completa sin pérdida de datos:** Agenda agrupada por día, reprogramación de turnos, registro de cobros con selección de medio de pago (Efectivo, Transferencia, Mercado Pago, Tarjeta), cancelación con gestión de reembolso, edición inline de clientes/servicios y archivado seguro para preservar el historial financiero.
- **Seguridad y calidad:** Validaciones estrictas en español con Zod, normalización de teléfonos, rate limiting por IP + honeypot en reservas públicas y 9 tests unitarios con Vitest.

---

## Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Framework Full Stack | Next.js 15 (App Router + Route Handlers) |
| Lenguaje | TypeScript (modo estricto) |
| Estilos & UI | Tailwind CSS v4 + Lucide Icons |
| Base de datos & ORM | Prisma ORM + PostgreSQL (Neon Serverless) |
| Autenticación & Validación | `jose` (JWT HttpOnly) + `bcryptjs` + `zod` |
| Testing & Deploy | Vitest + Vercel |

---

## Cuenta Demo incluida

El sistema precarga automáticamente un negocio de ejemplo (**Estudio Aura**) con servicios, clientes y turnos históricos/actuales:

- **Panel Admin (`/login`):** `demo@turnoflow.app` / `demo1234` *(botón de acceso rápido en `/login`)*
- **Página pública de reservas:** `/book/estudio-aura`

---

## Cómo correrlo en local

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar variables de entorno y configurar tu DATABASE_URL de PostgreSQL
cp .env.example .env

# 3. Generar cliente de Prisma, sincronizar tablas y cargar datos demo
npx prisma generate
npm run db:push
npm run db:seed

# 4. Levantar servidor de desarrollo
npm run dev
```

Abrí `http://localhost:3000` en tu navegador.

### Scripts disponibles

- `npm run dev` — Servidor de desarrollo
- `npm run build` — Genera Prisma Client y compila producción
- `npm run typecheck` — Verificación de tipos TypeScript
- `npm test` — Tests unitarios con Vitest
- `npm run db:studio` — Panel visual de base de datos (Prisma Studio)

---

## Licencia

MIT
