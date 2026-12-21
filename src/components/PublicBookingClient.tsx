"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Clock,
  CheckCircle2,
  Loader2,
  Calendar,
  User,
} from "lucide-react";
import { formatCurrency, formatReadableDate } from "@/lib/format";
import {
  DEFAULT_TIMEZONE,
  getBusinessInitials,
  getDayOfWeekForDateStr,
  getLocalDateStr,
  parseWorkDays,
} from "@/lib/scheduling";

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
  timezone: string;
  workStartHour: number;
  workEndHour: number;
  workDays: string;
  services: PublicService[];
}

interface DayOption {
  dateStr: string;
  weekdayShort: string;
  dayNumber: string;
  monthShort: string;
  isToday: boolean;
  isOpen: boolean;
}

function buildUpcomingDays(
  workDays: number[],
  timeZone: string,
  count = 14
): DayOption[] {
  const days: DayOption[] = [];
  const now = new Date();
  const todayStr = getLocalDateStr(now, timeZone);

  for (let i = 0; i < count; i++) {
    const d = new Date(now.getTime() + i * 86_400_000);
    const dateStr = getLocalDateStr(d, timeZone);
    const [y, m, day] = dateStr.split("-").map(Number);
    const utcMidday = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
    const dow = getDayOfWeekForDateStr(dateStr);

    const weekdayShort = new Intl.DateTimeFormat("es-AR", {
      timeZone: "UTC",
      weekday: "short",
    })
      .format(utcMidday)
      .replace(".", "");
    const monthShort = new Intl.DateTimeFormat("es-AR", {
      timeZone: "UTC",
      month: "short",
    })
      .format(utcMidday)
      .replace(".", "");

    days.push({
      dateStr,
      weekdayShort:
        weekdayShort.charAt(0).toUpperCase() + weekdayShort.slice(1),
      dayNumber: String(day),
      monthShort,
      isToday: dateStr === todayStr,
      isOpen: workDays.includes(dow),
    });
  }

  return days;
}

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

export default function PublicBookingClient({
  business,
}: {
  business: PublicBusiness;
}) {
  const timeZone = business.timezone || DEFAULT_TIMEZONE;
  const workDaysList = useMemo(
    () => parseWorkDays(business.workDays),
    [business.workDays]
  );

  const upcomingDays = useMemo(
    () => buildUpcomingDays(workDaysList, timeZone, 14),
    [workDaysList, timeZone]
  );

  const todayStr = useMemo(
    () => getLocalDateStr(new Date(), timeZone),
    [timeZone]
  );

  const initialOpenDate = useMemo(() => {
    const firstOpen = upcomingDays.find((d) => d.isOpen);
    return firstOpen?.dateStr ?? todayStr;
  }, [upcomingDays, todayStr]);

  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    business.services[0]?.id || ""
  );
  const [date, setDate] = useState<string>(initialOpenDate);
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState(""); // honeypot anti-bots

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    serviceName: string;
    date: string;
    time: string;
    priceCents: number;
  } | null>(null);

  const selectedService = business.services.find(
    (s) => s.id === selectedServiceId
  );

  const selectedDateIsOpen = useMemo(() => {
    const dow = getDayOfWeekForDateStr(date);
    return workDaysList.includes(dow);
  }, [date, workDaysList]);

  const loadSlots = useCallback(async () => {
    if (!selectedServiceId || !date) return;
    setLoadingSlots(true);
    setSelectedTime("");
    try {
      const res = await fetch(
        `/api/public/${business.slug}?date=${encodeURIComponent(date)}&serviceId=${encodeURIComponent(selectedServiceId)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      setSlots(Array.isArray(data.availableSlots) ? data.availableSlots : []);
    } catch {
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [business.slug, date, selectedServiceId]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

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
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo confirmar tu reserva");
        // Si el horario acaba de ocuparse (409), refrescar disponibilidad al instante
        if (res.status === 409) {
          await loadSlots();
        }
        setSubmitting(false);
        return;
      }

      setConfirmed({
        serviceName: selectedService?.name || "Servicio",
        date,
        time: selectedTime,
        priceCents: selectedService?.priceCents || 0,
      });
      // Refrescar slots en segundo plano para que no aparezca libre al reservar otro turno
      await loadSlots();
    } catch {
      setError("Error de conexión. Intentá nuevamente.");
    } finally {
      setSubmitting(false);
    }
  }

  const businessInitials = getBusinessInitials(business.businessName);
  const readableSelectedDate = formatReadableDate(date);

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 flex flex-col justify-between">
      <div className="mx-auto w-full max-w-3xl">
        {/* Status badge */}
        <div className="mb-5 flex items-center justify-end">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Reservas online activas
          </span>
        </div>

        {/* Business header */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white font-bold text-xl shadow-sm shrink-0">
                {businessInitials}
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
              ¡Solicitud de turno enviada!
            </h2>
            <p className="mt-2 text-slate-600">
              Tu turno quedó registrado como <strong>pendiente de confirmación</strong>{" "}
              en la agenda de <strong>{business.businessName}</strong>. El profesional
              la revisará a la brevedad.
            </p>

            <div className="mx-auto mt-6 max-w-sm rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm space-y-2">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Servicio:</span>
                <span className="font-semibold text-slate-900 text-right">
                  {confirmed.serviceName}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Fecha:</span>
                <span className="font-semibold text-slate-900 text-right">
                  {formatReadableDate(confirmed.date)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Horario:</span>
                <span className="font-semibold text-slate-900">
                  {confirmed.time} hs
                </span>
              </div>
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-2">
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
                loadSlots();
              }}
              className="mt-6 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Reservar otro turno
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Campo honeypot oculto anti-bots */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="booking-website">Sitio web</label>
              <input
                id="booking-website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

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
                        aria-pressed={active}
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

            {/* Step 2: Date (interactive day strip) & Time */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                    2
                  </span>
                  Seleccioná fecha y horario
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCustomDate((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  {showCustomDate ? "Ocultar calendario" : "Elegir otra fecha"}
                </button>
              </div>

              {/* Tira de los próximos 14 días */}
              <div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {upcomingDays.map((d) => {
                    const isSelected = date === d.dateStr;
                    return (
                      <button
                        key={d.dateStr}
                        type="button"
                        disabled={!d.isOpen}
                        onClick={() => setDate(d.dateStr)}
                        aria-pressed={isSelected}
                        className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-all ${
                          !d.isOpen
                            ? "border-slate-100 bg-slate-100/80 text-slate-400 cursor-not-allowed"
                            : isSelected
                            ? "border-blue-600 bg-blue-600 text-white shadow-sm cursor-pointer"
                            : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 cursor-pointer"
                        }`}
                      >
                        <span
                          className={`text-[11px] font-medium ${
                            isSelected ? "text-blue-100" : "text-slate-500"
                          }`}
                        >
                          {d.isToday ? "Hoy" : d.weekdayShort}
                        </span>
                        <span className="text-base font-bold leading-tight mt-0.5">
                          {d.dayNumber}
                        </span>
                        <span
                          className={`text-[10px] mt-0.5 ${
                            !d.isOpen
                              ? "text-slate-400 font-medium"
                              : isSelected
                              ? "text-blue-100"
                              : "text-slate-400"
                          }`}
                        >
                          {d.isOpen ? d.monthShort : "Cerrado"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {showCustomDate && (
                  <div className="mt-3 max-w-xs">
                    <label
                      htmlFor="custom-date-picker"
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Fecha posterior (calendario)
                    </label>
                    <input
                      id="custom-date-picker"
                      type="date"
                      value={date}
                      min={todayStr}
                      onChange={(e) => setDate(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                )}
              </div>

              {/* Horarios disponibles */}
              <div>
                <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2.5">
                  <Clock className="h-4 w-4 text-slate-400" />
                  Horarios disponibles para{" "}
                  <strong className="text-slate-900">{readableSelectedDate}</strong>
                </p>

                {!selectedDateIsOpen ? (
                  <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
                    El negocio permanece cerrado ese día. Elegí uno de los días
                    habilitados arriba.
                  </p>
                ) : loadingSlots ? (
                  <div className="flex items-center gap-2 text-sm text-slate-500 py-3">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Consultando agenda...
                  </div>
                ) : slots.length === 0 ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800">
                    Ya no quedan turnos libres para este día. Probá con otra fecha.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-56 overflow-y-auto pr-1">
                    {slots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedTime(slot)}
                        aria-pressed={selectedTime === slot}
                        className={`rounded-lg border px-2 py-2 text-sm font-medium transition-colors cursor-pointer ${
                          selectedTime === slot
                            ? "border-blue-600 bg-blue-600 text-white shadow-sm"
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
                  <label
                    htmlFor="booking-client-name"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Nombre y apellido *
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      id="booking-client-name"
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
                  <label
                    htmlFor="booking-client-phone"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    id="booking-client-phone"
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+54 9 11 1234-5678"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="booking-client-email"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Email (opcional)
                  </label>
                  <input
                    id="booking-client-email"
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="ana@ejemplo.com"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="booking-client-notes"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Comentarios o aclaraciones (opcional)
                  </label>
                  <textarea
                    id="booking-client-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej: Es mi primera consulta..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-600"
                >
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
                Solicitar turno
                {selectedTime
                  ? ` · ${readableSelectedDate}, ${selectedTime} hs`
                  : ""}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Discreet footer */}
      <footer className="mt-10 text-center text-xs text-slate-400">
        Reservas online potenciadas por{" "}
        <Link href="/" className="font-medium text-slate-500 hover:text-blue-600">
          TurnoFlow
        </Link>
      </footer>
    </div>
  );
}
