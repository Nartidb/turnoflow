"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Clock,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  Calendar,
  User,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface PublicService {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  color: string;
}

interface PublicBusiness {
  name: string;
  businessName: string;
  slug: string;
  profession: string;
  currency: string;
  workStartHour: number;
  workEndHour: number;
  workDays: string;
  services: PublicService[];
}

function getTomorrowDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function PublicBookingClient({
  business,
}: {
  business: PublicBusiness;
}) {
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    business.services[0]?.id || ""
  );
  const [date, setDate] = useState<string>(getTomorrowDateStr());
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    serviceName: string;
    date: string;
    time: string;
    priceCents: number;
  } | null>(null);

  const selectedService = business.services.find((s) => s.id === selectedServiceId);

  useEffect(() => {
    if (!selectedServiceId || !date) return;
    let active = true;
    setLoadingSlots(true);
    setSelectedTime("");

    fetch(
      `/api/public/${business.slug}?date=${encodeURIComponent(date)}&serviceId=${encodeURIComponent(selectedServiceId)}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setSlots(Array.isArray(data.availableSlots) ? data.availableSlots : []);
        }
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [business.slug, date, selectedServiceId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedServiceId || !selectedTime) {
      setError("Elegí un servicio y un horario disponible.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/${business.slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: selectedServiceId,
          date,
          time: selectedTime,
          clientName,
          clientPhone,
          clientEmail,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo confirmar tu reserva");
        setSubmitting(false);
        return;
      }

      setConfirmed({
        serviceName: selectedService?.name || "Servicio",
        date,
        time: selectedTime,
        priceCents: selectedService?.priceCents || 0,
      });
    } catch {
      setError("Error de conexión. Intentá nuevamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-3xl">
        {/* Top bar */}
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a TurnoFlow
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Reservas online activas
          </span>
        </div>

        {/* Business header */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white font-bold text-xl shadow-sm">
                {business.businessName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {business.businessName}
                </h1>
                <p className="text-sm text-slate-600">
                  {business.profession} · Con {business.name}
                </p>
              </div>
            </div>
            <div className="text-xs text-slate-500 bg-slate-50 rounded-xl px-3.5 py-2 border border-slate-200">
              Horario de atención:{" "}
              <strong className="text-slate-800">
                {String(business.workStartHour).padStart(2, "0")}:00 a{" "}
                {String(business.workEndHour).padStart(2, "0")}:00 hs
              </strong>
            </div>
          </div>
        </div>

        {confirmed ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h2 className="mt-4 text-2xl font-bold text-slate-900">
              ¡Turno reservado con éxito!
            </h2>
            <p className="mt-2 text-slate-600">
              Tu solicitud quedó registrada en la agenda de{" "}
              <strong>{business.businessName}</strong>.
            </p>

            <div className="mx-auto mt-6 max-w-sm rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Servicio:</span>
                <span className="font-semibold text-slate-900">{confirmed.serviceName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fecha:</span>
                <span className="font-semibold text-slate-900">{confirmed.date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Horario:</span>
                <span className="font-semibold text-slate-900">{confirmed.time} hs</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <span className="text-slate-500">Valor estimado:</span>
                <span className="font-bold text-blue-600">
                  {formatCurrency(confirmed.priceCents, business.currency)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setConfirmed(null);
                setSelectedTime("");
                setNotes("");
              }}
              className="mt-6 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Reservar otro turno
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Step 1: Service */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 mb-4">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                  1
                </span>
                Elegí un servicio
              </h2>

              {business.services.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Este negocio aún no tiene servicios publicados.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {business.services.map((service) => {
                    const active = service.id === selectedServiceId;
                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => setSelectedServiceId(service.id)}
                        className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                          active
                            ? "border-blue-600 bg-blue-50/60 ring-2 ring-blue-600/20"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {service.name}
                          </span>
                          <span className="font-bold text-blue-600 shrink-0">
                            {formatCurrency(service.priceCents, business.currency)}
                          </span>
                        </div>
                        {service.description && (
                          <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                            {service.description}
                          </p>
                        )}
                        <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          {service.durationMin} min
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 2: Date & Time */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 mb-4">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                  2
                </span>
                Seleccioná fecha y horario
              </h2>

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={date}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
                    <Clock className="h-4 w-4 text-slate-400" />
                    Horarios disponibles
                  </label>

                  {loadingSlots ? (
                    <div className="flex items-center gap-2 text-sm text-slate-500 py-3">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Consultando agenda...
                    </div>
                  ) : slots.length === 0 ? (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800">
                      No hay horarios disponibles para esta fecha. Probá otro día.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                      {slots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedTime(slot)}
                          className={`rounded-lg border px-2 py-2 text-sm font-medium transition-colors cursor-pointer ${
                            selectedTime === slot
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Step 3: Client Details */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 mb-4">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                  3
                </span>
                Tus datos de contacto
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Nombre y apellido *
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Ej: Ana García"
                      className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+54 9 11 1234-5678"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Email (opcional)
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="ana@ejemplo.com"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Comentarios o aclaraciones (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej: Es mi primera consulta..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              {error && (
                <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !selectedTime}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarCheck className="h-4 w-4" />
                )}
                Confirmar reserva{" "}
                {selectedTime ? `(${date} · ${selectedTime} hs)` : ""}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
