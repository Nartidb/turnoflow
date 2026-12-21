import Link from "next/link";
import { CalendarX2, ArrowLeft } from "lucide-react";

export default function PublicBusinessNotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <CalendarX2 className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Negocio no encontrado
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Este enlace de reservas no existe o el negocio cambió su dirección
          pública. Verificá el link con el profesional.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Ir a TurnoFlow
        </Link>
      </div>
    </div>
  );
}
