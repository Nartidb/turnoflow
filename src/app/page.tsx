import Link from "next/link";
import {
  CalendarCheck,
  Users,
  Wallet,
  Globe,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
  LayoutDashboard,
} from "lucide-react";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  const isLoggedIn = Boolean(session);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header responsive (B9 + M9) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-lg sm:text-xl tracking-tight shrink-0"
          >
            <span className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <CalendarCheck className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <span>
              Turno<span className="text-blue-600">Flow</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a
              href="#features"
              className="hover:text-slate-900 transition-colors"
            >
              Funcionalidades
            </a>
            <Link
              href="/book/estudio-aura"
              className="hover:text-slate-900 transition-colors"
            >
              Ver página de reservas
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 sm:px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Ir a mi panel</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg border border-slate-200 sm:border-transparent px-3 sm:px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Ingresar
                </Link>
                <Link
                  href="/register"
                  className="hidden sm:inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
                >
                  Crear cuenta gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden pt-16 sm:pt-20 pb-24">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            SaaS Multi-rubro · Consultorios, Estudios, Estética y Entrenadores
          </div>

          <h1 className="mx-auto max-w-4xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl leading-tight">
            Organizá tus turnos, clientes y cobros{" "}
            <span className="text-blue-600">en un solo lugar</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600 leading-relaxed">
            Compartí tu enlace público para que tus clientes reserven online
            24/7 sin superposiciones, llevá el historial de cada persona y
            controlá tus ingresos cobrados y pendientes en tiempo real.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href={isLoggedIn ? "/dashboard" : "/login"}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-base font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all sm:w-auto"
            >
              {isLoggedIn ? "Ir a mi panel" : "Probar Demo del Panel"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/book/estudio-aura"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 hover:bg-slate-50 transition-all sm:w-auto"
            >
              <Globe className="h-4 w-4 text-blue-600" />
              Ver enlace público de reserva
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm text-slate-500">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Sin
              superposición de horarios
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Control de
              pagos y caja
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Link público
              listo en segundos
            </span>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Todo lo que necesita un profesional independiente
            </h2>
            <p className="mt-3 text-slate-600">
              Diseñado para eliminar planillas de Excel y mensajes interminables
              de WhatsApp.
            </p>
          </div>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Globe,
                title: "Página pública de reservas",
                desc: "Cada negocio obtiene su propia URL (/book/tu-negocio) con disponibilidad calculada en tiempo real según tu jornada laboral.",
                color: "bg-blue-50 text-blue-600",
              },
              {
                icon: Clock,
                title: "Agenda anti-conflictos",
                desc: "El motor de disponibilidad bloquea automáticamente horarios ocupados según la duración exacta de cada servicio.",
                color: "bg-violet-50 text-violet-600",
              },
              {
                icon: Wallet,
                title: "Control de cobros y métricas",
                desc: "Registrá pagos por efectivo, transferencia, tarjeta o Mercado Pago y visualizá tus ingresos cobrados vs. pendientes.",
                color: "bg-emerald-50 text-emerald-600",
              },
              {
                icon: Users,
                title: "CRM simple de clientes",
                desc: "Guardá datos de contacto, notas privadas y cantidad de visitas de cada cliente en un directorio buscable.",
                color: "bg-amber-50 text-amber-600",
              },
              {
                icon: CalendarCheck,
                title: "Catálogo de servicios flexible",
                desc: "Definí duración, precio, color identificatorio y activá o pausá servicios cuando lo necesites.",
                color: "bg-rose-50 text-rose-600",
              },
              {
                icon: ShieldCheck,
                title: "Multi-tenant con autenticación",
                desc: "Sesiones seguras con JWT en cookies HttpOnly, contraseñas hasheadas y aislamiento completo de datos por negocio.",
                color: "bg-cyan-50 text-cyan-600",
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 hover:border-blue-200 hover:bg-white transition-all"
              >
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feat.color}`}
                >
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-sm text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} TurnoFlow · Proyecto SaaS Full Stack</p>
          <p>Next.js · TypeScript · Tailwind CSS · Prisma</p>
        </div>
      </footer>
    </div>
  );
}
