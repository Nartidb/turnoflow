"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  CalendarClock,
  LayoutDashboard,
  Calendar,
  Briefcase,
  Users,
  Settings,
  LogOut,
  Plus,
  ExternalLink,
  Copy,
  Check,
  Wallet,
  Clock,
  CheckCircle2,
  XCircle,
  Archive,
  Pencil,
  RotateCcw,
  Search,
  DollarSign,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import {
  formatCurrency,
  formatDateTime,
  formatDayGroupLabel,
  formatTime,
  PAYMENT_LABELS,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
} from "@/lib/format";
import {
  DEFAULT_TIMEZONE,
  SUPPORTED_TIMEZONES,
  generateAvailableSlots,
  getDayOfWeekForDateStr,
  getLocalDateStr,
  getZonedDateAndTime,
  parseWorkDays,
  slugify,
  zonedDateTimeToUtc,
} from "@/lib/scheduling";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  businessName: string;
  slug: string;
  profession: string;
  currency: string;
  timezone: string;
  workStartHour: number;
  workEndHour: number;
  workDays: string;
}

interface ServiceItem {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  color: string;
  active: boolean;
  _count?: { appointments: number };
}

interface ClientItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  _count?: { appointments: number };
}

interface AppointmentItem {
  id: string;
  serviceId: string;
  clientId: string;
  startTime: string;
  endTime: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  priceCents: number;
  notes: string | null;
  service: ServiceItem;
  client: ClientItem;
}

type TabKey = "overview" | "appointments" | "services" | "clients" | "settings";
type PeriodKey = "this_month" | "last_month" | "all";
type PaymentMethodKey = "CASH" | "TRANSFER" | "CARD" | "MERCADOPAGO";

const VALID_TABS: TabKey[] = [
  "overview",
  "appointments",
  "services",
  "clients",
  "settings",
];

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  CONFIRMED: "bg-blue-50 text-blue-700 border-blue-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-slate-100 text-slate-500 border-slate-200",
};

const PAYMENT_BADGE: Record<string, string> = {
  UNPAID: "bg-rose-50 text-rose-700 border-rose-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REFUNDED: "bg-slate-100 text-slate-600 border-slate-200",
};

const WEEK_DAYS = [
  { id: 0, letter: "D", short: "Dom", full: "Domingo" },
  { id: 1, letter: "L", short: "Lun", full: "Lunes" },
  { id: 2, letter: "M", short: "Mar", full: "Martes" },
  { id: 3, letter: "X", short: "Mié", full: "Miércoles" },
  { id: 4, letter: "J", short: "Jue", full: "Jueves" },
  { id: 5, letter: "V", short: "Vie", full: "Viernes" },
  { id: 6, letter: "S", short: "Sáb", full: "Sábado" },
];

const OPENING_HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 05..22
const CLOSING_HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06..23

const FIELD_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

function formatWorkDaysSummary(days: number[]): string {
  if (days.length === 0) return "Sin días seleccionados";
  if (days.length === 7) return "Todos los días";
  const key = days.join(",");
  if (key === "1,2,3,4,5") return "Lun a Vie";
  if (key === "1,2,3,4,5,6") return "Lun a Sáb";
  if (key === "0,6") return "Fines de semana";

  const labels = days
    .map((id) => WEEK_DAYS.find((d) => d.id === id)?.short)
    .filter(Boolean) as string[];

  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(", ")} y ${labels[labels.length - 1]}`;
}

function getMonthKey(dateInput: Date | string, timeZone: string): string {
  return getLocalDateStr(
    typeof dateInput === "string" ? new Date(dateInput) : dateInput,
    timeZone
  ).slice(0, 7); // YYYY-MM
}

function getPreviousMonthKey(currentMonthKey: string): string {
  const [y, m] = currentMonthKey.split("-").map(Number);
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, "0")}`;
}

export default function DashboardClient({
  initialUser,
  initialServices,
  initialClients,
  initialAppointments,
}: {
  initialUser: UserProfile;
  initialServices: ServiceItem[];
  initialClients: ClientItem[];
  initialAppointments: AppointmentItem[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("overview");
  const [period, setPeriod] = useState<PeriodKey>("this_month");
  const [user, setUser] = useState<UserProfile>(initialUser);
  const [services, setServices] = useState<ServiceItem[]>(initialServices);
  const [clients, setClients] = useState<ClientItem[]>(initialClients);
  const [appointments, setAppointments] =
    useState<AppointmentItem[]>(initialAppointments);

  const timeZone = user.timezone || DEFAULT_TIMEZONE;

  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    tone: "default" | "error";
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Estados de carga por acción (A2)
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Modales de confirmación (C2, A5)
  const [confirmArchive, setConfirmArchive] = useState<{
    kind: "client" | "service";
    id: string;
    name: string;
    apptCount: number;
  } | null>(null);

  const [confirmCancelAppt, setConfirmCancelAppt] =
    useState<AppointmentItem | null>(null);

  // Selector de medio de pago al marcar cobrado (A4)
  const [payingApptId, setPayingApptId] = useState<string | null>(null);

  // Reprogramación inline de turnos (M6)
  const [reschedulingApptId, setReschedulingApptId] = useState<string | null>(
    null
  );
  const [rescheduleForm, setRescheduleForm] = useState({ date: "", time: "" });

  // Filtros
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [clientSearch, setClientSearch] = useState("");

  // Formulario Nuevo Turno (A8, A9)
  const [showNewAppointment, setShowNewAppointment] = useState(false);
  const [apptForm, setApptForm] = useState(() => ({
    serviceId: initialServices[0]?.id || "",
    clientId: initialClients[0]?.id || "",
    date: getLocalDateStr(new Date(), initialUser.timezone || DEFAULT_TIMEZONE),
    time: `${String(initialUser.workStartHour).padStart(2, "0")}:00`,
    notes: "",
  }));
  const [allowScheduleOverride, setAllowScheduleOverride] = useState(false);

  // Formulario Servicios (crear + editar inline M6)
  const [showNewService, setShowNewService] = useState(false);
  const [serviceForm, setServiceForm] = useState({
    name: "",
    description: "",
    durationMin: 45,
    price: 20000,
    color: "#2563eb",
  });
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editServiceForm, setEditServiceForm] = useState({
    name: "",
    description: "",
    durationMin: 45,
    price: 0,
    color: "#2563eb",
  });

  // Formulario Clientes (crear + editar inline)
  const [showNewClient, setShowNewClient] = useState(false);
  const [clientForm, setClientForm] = useState({
    name: "",
    email: "",
    phone: "",
    notes: "",
  });
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editClientForm, setEditClientForm] = useState({
    name: "",
    email: "",
    phone: "",
    notes: "",
  });

  // Formulario Configuración (M5, B3, B4, C4)
  const [settingsForm, setSettingsForm] = useState({
    businessName: initialUser.businessName,
    profession: initialUser.profession,
    slug: initialUser.slug,
    currency: initialUser.currency,
    timezone: initialUser.timezone || DEFAULT_TIMEZONE,
    workStartHour: initialUser.workStartHour,
    workEndHour: initialUser.workEndHour,
    workDays: initialUser.workDays,
  });

  // Sincronizar pestaña con query param ?tab=... (M4)
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const qTab = params.get("tab") as TabKey | null;
      if (qTab && VALID_TABS.includes(qTab)) {
        setTab(qTab);
      } else {
        setTab("overview");
      }
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  function navigateTab(nextTab: TabKey) {
    setTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextTab === "overview") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", nextTab);
      }
      window.history.pushState({}, "", url.toString());
    }
  }

  // Toast fijo con clearTimeout (M1)
  function showToast(message: string, tone: "default" | "error" = "default") {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Helper centralizado de peticiones con manejo de 401 y errores (A3)
  async function apiRequest<T = Record<string, unknown>>(
    url: string,
    options?: RequestInit
  ): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options?.headers || {}),
        },
      });
      if (res.status === 401) {
        showToast("Tu sesión expiró. Redirigiendo al inicio de sesión...", "error");
        router.push("/login");
        router.refresh();
        return { ok: false, error: "Sesión expirada" };
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          typeof data?.error === "string"
            ? data.error
            : "Ocurrió un error al procesar la operación";
        return { ok: false, error: msg };
      }
      return { ok: true, data: data as T };
    } catch {
      return { ok: false, error: "Error de conexión con el servidor" };
    }
  }

  // Contadores dinámicos de turnos por cliente y servicio (M2)
  const { clientApptCounts, serviceApptCounts } = useMemo(() => {
    const cMap = new Map<string, number>();
    const sMap = new Map<string, number>();
    for (const a of appointments) {
      if (a.status === "CANCELLED") continue;
      cMap.set(a.clientId, (cMap.get(a.clientId) ?? 0) + 1);
      sMap.set(a.serviceId, (sMap.get(a.serviceId) ?? 0) + 1);
    }
    return { clientApptCounts: cMap, serviceApptCounts: sMap };
  }, [appointments]);

  // Métricas con filtro de período (M12) y caja coherente (A5)
  const metrics = useMemo(() => {
    const now = new Date();
    const todayStr = getLocalDateStr(now, timeZone);
    const currentMonthKey = todayStr.slice(0, 7);
    const lastMonthKey = getPreviousMonthKey(currentMonthKey);

    const inPeriod = (a: AppointmentItem) => {
      if (period === "all") return true;
      const mKey = getMonthKey(a.startTime, timeZone);
      return period === "this_month"
        ? mKey === currentMonthKey
        : mKey === lastMonthKey;
    };

    const periodAppts = appointments.filter(inPeriod);

    // Ingresos cobrados: todo turno PAID (si se canceló SIN reembolso, la plata sigue en caja;
    // si se reembolsó, paymentStatus === "REFUNDED" y no suma).
    const paidCents = periodAppts
      .filter((a) => a.paymentStatus === "PAID")
      .reduce((acc, a) => acc + a.priceCents, 0);

    // Comparación con el mes anterior cuando se mira "Este mes"
    const prevMonthPaidCents = appointments
      .filter(
        (a) =>
          getMonthKey(a.startTime, timeZone) === lastMonthKey &&
          a.paymentStatus === "PAID"
      )
      .reduce((acc, a) => acc + a.priceCents, 0);

    const unpaidCents = periodAppts
      .filter((a) => a.status !== "CANCELLED" && a.paymentStatus === "UNPAID")
      .reduce((acc, a) => acc + a.priceCents, 0);

    const upcomingAppts = appointments
      .filter((a) => {
        if (a.status === "CANCELLED" || a.status === "COMPLETED") return false;
        const apptDateStr = getLocalDateStr(new Date(a.startTime), timeZone);
        return apptDateStr >= todayStr;
      })
      .sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      );

    // Ingresos por servicio dentro del período elegido
    const revenueByService = new Map<
      string,
      { name: string; color: string; cents: number; count: number }
    >();
    for (const a of periodAppts) {
      if (a.status === "CANCELLED" && a.paymentStatus !== "PAID") continue;
      const current = revenueByService.get(a.serviceId) ?? {
        name: a.service.name,
        color: a.service.color,
        cents: 0,
        count: 0,
      };
      current.cents += a.priceCents;
      current.count += 1;
      revenueByService.set(a.serviceId, current);
    }

    const serviceBreakdown = Array.from(revenueByService.values()).sort(
      (a, b) => b.cents - a.cents
    );
    const maxServiceCents = Math.max(
      ...serviceBreakdown.map((s) => s.cents),
      1
    );

    return {
      paidCents,
      prevMonthPaidCents,
      unpaidCents,
      upcomingCount: upcomingAppts.length,
      upcomingAppts,
      totalClients: clients.length,
      serviceBreakdown,
      maxServiceCents,
      todayStr,
    };
  }, [appointments, clients.length, period, timeZone]);

  // Turnos filtrados y agrupados por día (M3)
  const groupedAppointments = useMemo(() => {
    const filtered = appointments
      .filter((a) => {
        if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
        if (paymentFilter !== "ALL" && a.paymentStatus !== paymentFilter)
          return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
      );

    const groups: { dateStr: string; label: string; items: AppointmentItem[] }[] =
      [];
    const map = new Map<string, AppointmentItem[]>();

    for (const a of filtered) {
      const dateStr = getLocalDateStr(new Date(a.startTime), timeZone);
      const list = map.get(dateStr) ?? [];
      list.push(a);
      map.set(dateStr, list);
    }

    for (const [dateStr, items] of map.entries()) {
      // Dentro de cada día, ordenar de más temprano a más tarde
      items.sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      );
      groups.push({
        dateStr,
        label: formatDayGroupLabel(dateStr, timeZone),
        items,
      });
    }

    return groups;
  }, [appointments, statusFilter, paymentFilter, timeZone]);

  // Horarios libres sugeridos para el formulario "Nuevo turno" (A9)
  const suggestedSlotsForNewAppt = useMemo(() => {
    const svc = services.find((s) => s.id === apptForm.serviceId);
    if (!svc || !apptForm.date) return [];

    const sameDayActive = appointments
      .filter((a) => {
        if (a.status === "CANCELLED") return false;
        return getLocalDateStr(new Date(a.startTime), timeZone) === apptForm.date;
      })
      .map((a) => ({
        startTime: new Date(a.startTime),
        endTime: new Date(a.endTime),
      }));

    return generateAvailableSlots({
      dateStr: apptForm.date,
      workStartHour: user.workStartHour,
      workEndHour: user.workEndHour,
      workDays: parseWorkDays(user.workDays),
      durationMin: svc.durationMin,
      timeZone,
      existingAppointments: sameDayActive,
    });
  }, [appointments, apptForm.date, apptForm.serviceId, services, timeZone, user]);

  // Advertencia si el turno que se está creando está fuera de horario / día cerrado / pasado (A9)
  const newApptWarning = useMemo(() => {
    if (!apptForm.date || !apptForm.time) return null;
    const warnings: string[] = [];
    const dow = getDayOfWeekForDateStr(apptForm.date);
    const workDays = parseWorkDays(user.workDays);
    if (!workDays.includes(dow)) {
      warnings.push("es un día configurado como cerrado");
    }

    const [hour, minute] = apptForm.time.split(":").map(Number);
    const svc = services.find((s) => s.id === apptForm.serviceId);
    const dur = svc?.durationMin ?? 30;
    const startMin = hour * 60 + minute;
    const endMin = startMin + dur;
    if (startMin < user.workStartHour * 60 || endMin > user.workEndHour * 60) {
      warnings.push(
        `está fuera de tu horario (${String(user.workStartHour).padStart(2, "0")}:00–${String(user.workEndHour).padStart(2, "0")}:00)`
      );
    }

    const candidateUtc = zonedDateTimeToUtc(
      apptForm.date,
      apptForm.time,
      timeZone
    );
    if (candidateUtc < new Date()) {
      warnings.push("corresponde a una fecha/hora pasada");
    }

    if (warnings.length === 0) return null;
    return `Atención: este turno ${warnings.join(" y ")}.`;
  }, [apptForm.date, apptForm.time, apptForm.serviceId, services, timeZone, user]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q))
    );
  }, [clients, clientSearch]);

  async function handleLogout() {
    setBusyKey("logout");
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function handleCopyPublicLink() {
    const url = `${window.location.origin}/book/${user.slug}`;
    navigator.clipboard?.writeText(url);
    setCopied(true);
    showToast("Enlace público copiado al portapapeles");
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCreateAppointment(e: React.FormEvent) {
    e.preventDefault();
    if (newApptWarning && !allowScheduleOverride) {
      showToast(
        "Confirmá la casilla para agendar fuera de horario o elegí un horario libre",
        "error"
      );
      return;
    }
    setBusyKey("create-appt");
    const startTimeUtc = zonedDateTimeToUtc(
      apptForm.date,
      apptForm.time,
      timeZone
    );
    const result = await apiRequest<{ appointment: AppointmentItem }>(
      "/api/appointments",
      {
        method: "POST",
        body: JSON.stringify({
          serviceId: apptForm.serviceId,
          clientId: apptForm.clientId,
          startTime: startTimeUtc.toISOString(),
          notes: apptForm.notes,
        }),
      }
    );
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setAppointments((prev) => [result.data.appointment, ...prev]);
    setShowNewAppointment(false);
    setAllowScheduleOverride(false);
    setApptForm((f) => ({ ...f, notes: "" }));
    showToast("Turno agendado correctamente");
  }

  async function handleUpdateAppointment(
    id: string,
    patch: {
      status?: string;
      paymentStatus?: string;
      paymentMethod?: PaymentMethodKey | null;
      startTime?: string;
    },
    successMsg = "Turno actualizado"
  ) {
    setBusyKey(`appt-${id}`);
    const result = await apiRequest<{ appointment: AppointmentItem }>(
      `/api/appointments/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      }
    );
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return false;
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? result.data.appointment : a))
    );
    showToast(successMsg);
    return true;
  }

  function startReschedule(a: AppointmentItem) {
    const { dateStr, timeStr } = getZonedDateAndTime(a.startTime, timeZone);
    setReschedulingApptId(a.id);
    setRescheduleForm({ date: dateStr, time: timeStr });
  }

  async function handleRescheduleSubmit(e: React.FormEvent, id: string) {
    e.preventDefault();
    const startTimeUtc = zonedDateTimeToUtc(
      rescheduleForm.date,
      rescheduleForm.time,
      timeZone
    );
    const ok = await handleUpdateAppointment(
      id,
      { startTime: startTimeUtc.toISOString() },
      "Turno reprogramado correctamente"
    );
    if (ok) setReschedulingApptId(null);
  }

  async function handleCreateService(e: React.FormEvent) {
    e.preventDefault();
    setBusyKey("create-service");
    const result = await apiRequest<{ service: ServiceItem }>("/api/services", {
      method: "POST",
      body: JSON.stringify(serviceForm),
    });
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setServices((prev) => [
      { ...result.data.service, _count: { appointments: 0 } },
      ...prev,
    ]);
    setShowNewService(false);
    setServiceForm({
      name: "",
      description: "",
      durationMin: 45,
      price: 20000,
      color: "#2563eb",
    });
    showToast("Servicio creado");
  }

  function startEditService(service: ServiceItem) {
    setEditingServiceId(service.id);
    setEditServiceForm({
      name: service.name,
      description: service.description || "",
      durationMin: service.durationMin,
      price: Math.round(service.priceCents / 100),
      color: service.color,
    });
  }

  async function handleUpdateService(e: React.FormEvent, id: string) {
    e.preventDefault();
    setBusyKey(`edit-service-${id}`);
    const result = await apiRequest<{ service: ServiceItem }>(
      `/api/services/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(editServiceForm),
      }
    );
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...result.data.service } : s))
    );
    setAppointments((prev) =>
      prev.map((a) =>
        a.serviceId === id
          ? { ...a, service: { ...a.service, ...result.data.service } }
          : a
      )
    );
    setEditingServiceId(null);
    showToast("Servicio actualizado");
  }

  async function handleToggleService(service: ServiceItem) {
    setBusyKey(`toggle-service-${service.id}`);
    const nextActive = !service.active;
    const result = await apiRequest<{ service: ServiceItem }>(
      `/api/services/${service.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ active: nextActive }),
      }
    );
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setServices((prev) =>
      prev.map((s) =>
        s.id === service.id ? { ...s, ...result.data.service } : s
      )
    );
    showToast(
      nextActive
        ? "Servicio activado: ahora aparece en tu página pública"
        : "Servicio pausado: ya no aparece en tu página pública"
    );
  }

  async function executeArchive() {
    if (!confirmArchive) return;
    const { kind, id } = confirmArchive;
    setBusyKey(`archive-${id}`);
    const endpoint =
      kind === "client" ? `/api/clients/${id}` : `/api/services/${id}`;
    const result = await apiRequest(endpoint, { method: "DELETE" });
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    if (kind === "client") {
      setClients((prev) => prev.filter((c) => c.id !== id));
      if (editingClientId === id) setEditingClientId(null);
      showToast("Cliente archivado (se conservó su historial de turnos)");
    } else {
      setServices((prev) => prev.filter((s) => s.id !== id));
      if (editingServiceId === id) setEditingServiceId(null);
      showToast("Servicio archivado (se conservó su historial de turnos)");
    }
    setConfirmArchive(null);
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    setBusyKey("create-client");
    const result = await apiRequest<{ client: ClientItem }>("/api/clients", {
      method: "POST",
      body: JSON.stringify(clientForm),
    });
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setClients((prev) => [
      { ...result.data.client, _count: { appointments: 0 } },
      ...prev,
    ]);
    setShowNewClient(false);
    setClientForm({ name: "", email: "", phone: "", notes: "" });
    showToast("Cliente agregado");
  }

  function startEditClient(client: ClientItem) {
    setEditingClientId(client.id);
    setEditClientForm({
      name: client.name,
      email: client.email || "",
      phone: client.phone || "",
      notes: client.notes || "",
    });
  }

  async function handleUpdateClient(e: React.FormEvent, id: string) {
    e.preventDefault();
    setBusyKey(`edit-client-${id}`);
    const result = await apiRequest<{ client: ClientItem }>(
      `/api/clients/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(editClientForm),
      }
    );
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setClients((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...result.data.client } : c))
    );
    setAppointments((prev) =>
      prev.map((a) =>
        a.clientId === id
          ? { ...a, client: { ...a.client, ...result.data.client } }
          : a
      )
    );
    setEditingClientId(null);
    showToast("Cliente actualizado");
  }

  const selectedSettingsDays = useMemo(
    () => parseWorkDays(settingsForm.workDays),
    [settingsForm.workDays]
  );

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (selectedSettingsDays.length === 0) {
      showToast("Elegí al menos un día laboral", "error");
      return;
    }
    setBusyKey("save-settings");
    const result = await apiRequest<{ user: UserProfile }>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(settingsForm),
    });
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setUser(result.data.user);
    setSettingsForm({
      businessName: result.data.user.businessName,
      profession: result.data.user.profession,
      slug: result.data.user.slug,
      currency: result.data.user.currency,
      timezone: result.data.user.timezone || DEFAULT_TIMEZONE,
      workStartHour: result.data.user.workStartHour,
      workEndHour: result.data.user.workEndHour,
      workDays: result.data.user.workDays,
    });
    showToast("Configuración guardada");
  }

  const navItems: {
    key: TabKey;
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    { key: "overview", label: "Resumen", icon: LayoutDashboard },
    { key: "appointments", label: "Turnos y Cobros", icon: Calendar },
    { key: "services", label: "Servicios", icon: Briefcase },
    { key: "clients", label: "Clientes", icon: Users },
    { key: "settings", label: "Configuración", icon: Settings },
  ];

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-4 lg:p-5 border-b border-slate-100 flex items-center justify-between gap-2">
            <Link href="/" className="flex items-center gap-2.5 font-bold text-lg">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <CalendarCheck className="h-4 w-4" />
              </span>
              <span>
                Turno<span className="text-blue-600">Flow</span>
              </span>
            </Link>

            {/* Botón cerrar sesión visible en mobile (C3) */}
            <button
              type="button"
              onClick={handleLogout}
              disabled={busyKey === "logout"}
              aria-label="Cerrar sesión"
              className="inline-flex lg:hidden items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>

          <div className="px-4 py-4 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {user.businessName}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.profession}</p>
            <div className="mt-3 flex items-center gap-1.5">
              <Link
                href={`/book/${user.slug}`}
                target="_blank"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Link público
              </Link>
              <button
                type="button"
                onClick={handleCopyPublicLink}
                title="Copiar enlace público"
                aria-label="Copiar enlace público de reservas"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          <nav
            aria-label="Navegación principal"
            className="p-3 flex lg:flex-col gap-1 overflow-x-auto"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigateTab(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-100 hidden lg:block">
          <div className="mb-3 px-2">
            <p className="text-xs font-medium text-slate-900 truncate">
              {user.name}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={busyKey === "logout"}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main
        className={`flex-1 min-h-0 p-5 lg:p-8 max-w-6xl w-full mx-auto ${
          tab === "clients"
            ? "flex flex-col lg:overflow-hidden"
            : "lg:overflow-y-auto"
        }`}
      >
        {/* OVERVIEW TAB */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Hola, {user.name.split(" ")[0]} 👋
                </h1>
                <p className="text-sm text-slate-600">
                  Resumen de actividad e ingresos de {user.businessName}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Selector de período (M12) */}
                <select
                  aria-label="Período de métricas"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as PeriodKey)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="this_month">Este mes</option>
                  <option value="last_month">Mes anterior</option>
                  <option value="all">Todo el historial</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    navigateTab("appointments");
                    setShowNewAppointment(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Nuevo turno
                </button>
              </div>
            </div>

            {/* KPI cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Ingresos cobrados</span>
                  <Wallet className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {formatCurrency(metrics.paidCents, user.currency)}
                </p>
                <p className="mt-1 text-xs text-emerald-600 font-medium">
                  {period === "this_month" && metrics.prevMonthPaidCents > 0
                    ? `Mes anterior: ${formatCurrency(metrics.prevMonthPaidCents, user.currency)}`
                    : "Pagos confirmados"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Pendiente de cobro</span>
                  <DollarSign className="h-4 w-4 text-rose-500" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {formatCurrency(metrics.unpaidCents, user.currency)}
                </p>
                <p className="mt-1 text-xs text-rose-600 font-medium">
                  Turnos activos sin cobrar
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Próximos turnos</span>
                  <Clock className="h-4 w-4 text-blue-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {metrics.upcomingCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Desde hoy en adelante
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Clientes activos</span>
                  <Users className="h-4 w-4 text-violet-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {metrics.totalClients}
                </p>
                <p className="mt-1 text-xs text-slate-500">En tu directorio</p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              {/* Facturación por servicio */}
              <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900 mb-4">
                  Facturación por servicio
                </h2>
                {metrics.serviceBreakdown.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No hay turnos registrados en este período.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {metrics.serviceBreakdown.map((item) => {
                      const pct = Math.round(
                        (item.cents / metrics.maxServiceCents) * 100
                      );
                      return (
                        <div key={item.name}>
                          <div className="flex items-center justify-between text-sm mb-1">
                            <span className="font-medium text-slate-800 truncate pr-2">
                              {item.name}
                            </span>
                            <span className="font-semibold text-slate-900 shrink-0">
                              {formatCurrency(item.cents, user.currency)}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: item.color,
                              }}
                            />
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {item.count} {item.count === 1 ? "turno" : "turnos"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Turnos de hoy y próximos (M3) */}
              <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Turnos de hoy y próximos
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigateTab("appointments")}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Ver agenda completa →
                  </button>
                </div>

                {metrics.upcomingAppts.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    No tenés turnos pendientes desde hoy en adelante.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {metrics.upcomingAppts.slice(0, 6).map((a) => {
                      const isToday =
                        getLocalDateStr(new Date(a.startTime), timeZone) ===
                        metrics.todayStr;
                      return (
                        <div
                          key={a.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {a.client.name}
                              </p>
                              {isToday && (
                                <span className="rounded-md bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                                  Hoy
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 truncate">
                              {a.service.name} ·{" "}
                              {formatDateTime(a.startTime, timeZone)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                STATUS_BADGE[a.status] || ""
                              }`}
                            >
                              {STATUS_LABELS[a.status] || a.status}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                PAYMENT_BADGE[a.paymentStatus] || ""
                              }`}
                            >
                              {PAYMENT_LABELS[a.paymentStatus] ||
                                a.paymentStatus}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* APPOINTMENTS TAB */}
        {tab === "appointments" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Turnos y Cobros
                </h1>
                <p className="text-sm text-slate-600">
                  Gestioná tu agenda por día, reprogramá y registrá los pagos
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewAppointment((v) => !v)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Nuevo turno
              </button>
            </div>

            {showNewAppointment && (
              <form
                onSubmit={handleCreateAppointment}
                className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm space-y-4"
              >
                <h3 className="font-bold text-slate-900">Agendar nuevo turno</h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label
                      htmlFor="new-appt-client"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Cliente *
                    </label>
                    <select
                      id="new-appt-client"
                      required
                      value={apptForm.clientId}
                      onChange={(e) =>
                        setApptForm({ ...apptForm, clientId: e.target.value })
                      }
                      className={FIELD_CLASS}
                    >
                      <option value="">Elegir cliente...</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="new-appt-service"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Servicio *
                    </label>
                    <select
                      id="new-appt-service"
                      required
                      value={apptForm.serviceId}
                      onChange={(e) =>
                        setApptForm({ ...apptForm, serviceId: e.target.value })
                      }
                      className={FIELD_CLASS}
                    >
                      <option value="">Elegir servicio...</option>
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.durationMin}m)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="new-appt-date"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Fecha *
                    </label>
                    <input
                      id="new-appt-date"
                      type="date"
                      required
                      value={apptForm.date}
                      onChange={(e) => {
                        setAllowScheduleOverride(false);
                        setApptForm({ ...apptForm, date: e.target.value });
                      }}
                      className={FIELD_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-appt-time"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Hora *
                    </label>
                    <input
                      id="new-appt-time"
                      type="time"
                      required
                      value={apptForm.time}
                      onChange={(e) => {
                        setAllowScheduleOverride(false);
                        setApptForm({ ...apptForm, time: e.target.value });
                      }}
                      className={FIELD_CLASS}
                    />
                  </div>
                </div>

                {/* Horarios libres sugeridos (A9) */}
                {suggestedSlotsForNewAppt.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-slate-600 mb-2">
                      Horarios libres sugeridos para este día:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedSlotsForNewAppt.slice(0, 14).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            setAllowScheduleOverride(false);
                            setApptForm((f) => ({ ...f, time: slot }));
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            apptForm.time === slot
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="new-appt-notes"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Notas (opcional)
                  </label>
                  <input
                    id="new-appt-notes"
                    type="text"
                    value={apptForm.notes}
                    onChange={(e) =>
                      setApptForm({ ...apptForm, notes: e.target.value })
                    }
                    placeholder="Ej: Trae estudios médicos"
                    className={FIELD_CLASS}
                  />
                </div>

                {newApptWarning && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-2">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                      {newApptWarning}
                    </p>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowScheduleOverride}
                        onChange={(e) =>
                          setAllowScheduleOverride(e.target.checked)
                        }
                        className="rounded border-amber-400"
                      />
                      <span>Confirmar y agendar de todos modos</span>
                    </label>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewAppointment(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={busyKey === "create-appt"}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    {busyKey === "create-appt" && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Guardar turno
                  </button>
                </div>
              </form>
            )}

            {/* Filters */}
            <div className="flex flex-wrap gap-3">
              <select
                aria-label="Filtrar por estado de turno"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="ALL">Todos los estados</option>
                <option value="PENDING">Pendientes</option>
                <option value="CONFIRMED">Confirmados</option>
                <option value="COMPLETED">Completados</option>
                <option value="CANCELLED">Cancelados</option>
              </select>

              <select
                aria-label="Filtrar por estado de pago"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="ALL">Todos los pagos</option>
                <option value="UNPAID">Sin cobrar</option>
                <option value="PAID">Cobrados</option>
                <option value="REFUNDED">Reembolsados</option>
              </select>
            </div>

            {/* Appointments grouped by day (M3) */}
            {groupedAppointments.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
                No hay turnos que coincidan con estos filtros.
              </div>
            ) : (
              <div className="space-y-4">
                {groupedAppointments.map((group) => (
                  <div
                    key={group.dateStr}
                    className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
                  >
                    <div className="bg-slate-50/90 border-b border-slate-200/80 px-5 py-2.5 flex items-center justify-between">
                      <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                        {group.label}
                      </h2>
                      <span className="text-xs text-slate-500">
                        {group.items.length}{" "}
                        {group.items.length === 1 ? "turno" : "turnos"}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {group.items.map((a) => {
                        const isBusy = busyKey === `appt-${a.id}`;
                        const isRescheduling = reschedulingApptId === a.id;
                        const isChoosingPayment = payingApptId === a.id;

                        return (
                          <div
                            key={a.id}
                            className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/60"
                          >
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                              <div className="flex items-start gap-3">
                                <span
                                  className="mt-1.5 h-3 w-3 rounded-full shrink-0"
                                  style={{ backgroundColor: a.service.color }}
                                />
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-slate-900">
                                      {a.client.name}
                                    </span>
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                                        STATUS_BADGE[a.status] || ""
                                      }`}
                                    >
                                      {STATUS_LABELS[a.status] || a.status}
                                    </span>
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                                        PAYMENT_BADGE[a.paymentStatus] || ""
                                      }`}
                                    >
                                      {PAYMENT_LABELS[a.paymentStatus] ||
                                        a.paymentStatus}
                                      {a.paymentMethod
                                        ? ` · ${PAYMENT_METHOD_LABELS[a.paymentMethod] || a.paymentMethod}`
                                        : ""}
                                    </span>
                                  </div>
                                  <p className="text-sm text-slate-600 mt-0.5">
                                    <span className="font-semibold text-slate-900">
                                      {formatTime(a.startTime, timeZone)} hs
                                    </span>{" "}
                                    · {a.service.name} ·{" "}
                                    <span className="font-semibold text-blue-600">
                                      {formatCurrency(
                                        a.priceCents,
                                        user.currency
                                      )}
                                    </span>
                                  </p>
                                  {a.notes && (
                                    <p className="text-xs text-slate-500 mt-1">
                                      {a.notes}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {a.status === "PENDING" && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleUpdateAppointment(
                                        a.id,
                                        { status: "CONFIRMED" },
                                        "Turno confirmado"
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Confirmar
                                  </button>
                                )}

                                {a.status !== "COMPLETED" &&
                                  a.status !== "CANCELLED" && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => startReschedule(a)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                                      >
                                        <CalendarClock className="h-3.5 w-3.5" />
                                        Reprogramar
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleUpdateAppointment(
                                            a.id,
                                            { status: "COMPLETED" },
                                            "Turno marcado como completado"
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                        Completar
                                      </button>
                                    </>
                                  )}

                                {a.paymentStatus === "UNPAID" &&
                                  a.status !== "CANCELLED" && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        setPayingApptId(
                                          isChoosingPayment ? null : a.id
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                    >
                                      <Wallet className="h-3.5 w-3.5" />
                                      Marcar cobrado
                                    </button>
                                  )}

                                {a.status !== "CANCELLED" ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmCancelAppt(a)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 disabled:opacity-50 cursor-pointer"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Cancelar
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleUpdateAppointment(
                                        a.id,
                                        { status: "CONFIRMED" },
                                        "Turno reactivado"
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 cursor-pointer"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Reactivar
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Selector de medio de pago (A4) */}
                            {isChoosingPayment && (
                              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-emerald-900">
                                  ¿Con qué medio pagó {a.client.name}?
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {(
                                    [
                                      "CASH",
                                      "TRANSFER",
                                      "MERCADOPAGO",
                                      "CARD",
                                    ] as PaymentMethodKey[]
                                  ).map((method) => (
                                    <button
                                      key={method}
                                      type="button"
                                      disabled={isBusy}
                                      onClick={async () => {
                                        const ok =
                                          await handleUpdateAppointment(
                                            a.id,
                                            {
                                              paymentStatus: "PAID",
                                              paymentMethod: method,
                                            },
                                            `Cobro registrado (${PAYMENT_METHOD_LABELS[method]})`
                                          );
                                        if (ok) setPayingApptId(null);
                                      }}
                                      className="rounded-lg bg-white border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                                    >
                                      {PAYMENT_METHOD_LABELS[method]}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => setPayingApptId(null)}
                                    className="rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                                  >
                                    Cerrar
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Formulario inline de reprogramación (M6) */}
                            {isRescheduling && (
                              <form
                                onSubmit={(e) => handleRescheduleSubmit(e, a.id)}
                                className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 flex flex-wrap items-end gap-3"
                              >
                                <div>
                                  <label
                                    htmlFor={`resched-date-${a.id}`}
                                    className="block text-[11px] font-medium text-slate-700 mb-1"
                                  >
                                    Nueva fecha
                                  </label>
                                  <input
                                    id={`resched-date-${a.id}`}
                                    type="date"
                                    required
                                    value={rescheduleForm.date}
                                    onChange={(e) =>
                                      setRescheduleForm({
                                        ...rescheduleForm,
                                        date: e.target.value,
                                      })
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`resched-time-${a.id}`}
                                    className="block text-[11px] font-medium text-slate-700 mb-1"
                                  >
                                    Nuevo horario
                                  </label>
                                  <input
                                    id={`resched-time-${a.id}`}
                                    type="time"
                                    required
                                    value={rescheduleForm.time}
                                    onChange={(e) =>
                                      setRescheduleForm({
                                        ...rescheduleForm,
                                        time: e.target.value,
                                      })
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                                  />
                                </div>
                                <div className="flex gap-2 ml-auto">
                                  <button
                                    type="button"
                                    onClick={() => setReschedulingApptId(null)}
                                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={isBusy}
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                                  >
                                    {isBusy && (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    )}
                                    Guardar horario
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SERVICES TAB */}
        {tab === "services" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Servicios</h1>
                <p className="text-sm text-slate-600">
                  Los servicios activos se muestran en tu página pública de
                  reservas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewService((v) => !v)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Nuevo servicio
              </button>
            </div>

            {showNewService && (
              <form
                onSubmit={handleCreateService}
                className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm space-y-4"
              >
                <h3 className="font-bold text-slate-900">Crear servicio</h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="new-svc-name"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Nombre *
                    </label>
                    <input
                      id="new-svc-name"
                      type="text"
                      required
                      value={serviceForm.name}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, name: e.target.value })
                      }
                      placeholder="Ej: Sesión Individual"
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-svc-duration"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Duración (min) *
                    </label>
                    <input
                      id="new-svc-duration"
                      type="number"
                      min={15}
                      max={480}
                      step={5}
                      required
                      value={serviceForm.durationMin}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          durationMin: Number(e.target.value),
                        })
                      }
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-svc-price"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Precio ({user.currency}) *
                    </label>
                    <input
                      id="new-svc-price"
                      type="number"
                      min={0}
                      required
                      value={serviceForm.price}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          price: Number(e.target.value),
                        })
                      }
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label
                      htmlFor="new-svc-desc"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Descripción
                    </label>
                    <input
                      id="new-svc-desc"
                      type="text"
                      value={serviceForm.description}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          description: e.target.value,
                        })
                      }
                      placeholder="Breve detalle visible para el cliente"
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-svc-color"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Color
                    </label>
                    <input
                      id="new-svc-color"
                      type="color"
                      value={serviceForm.color}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, color: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-slate-300 p-1"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewService(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={busyKey === "create-service"}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    {busyKey === "create-service" && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Guardar servicio
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {services.map((s) => {
                const isEditing = editingServiceId === s.id;
                const svcApptCount = serviceApptCounts.get(s.id) ?? 0;

                if (isEditing) {
                  return (
                    <form
                      key={s.id}
                      onSubmit={(e) => handleUpdateService(e, s.id)}
                      className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 shadow-sm space-y-3"
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`edit-svc-name-${s.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Nombre *
                          </label>
                          <input
                            id={`edit-svc-name-${s.id}`}
                            type="text"
                            required
                            value={editServiceForm.name}
                            onChange={(e) =>
                              setEditServiceForm({
                                ...editServiceForm,
                                name: e.target.value,
                              })
                            }
                            className={FIELD_CLASS}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-svc-dur-${s.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Duración (min) *
                          </label>
                          <input
                            id={`edit-svc-dur-${s.id}`}
                            type="number"
                            min={15}
                            max={480}
                            required
                            value={editServiceForm.durationMin}
                            onChange={(e) =>
                              setEditServiceForm({
                                ...editServiceForm,
                                durationMin: Number(e.target.value),
                              })
                            }
                            className={FIELD_CLASS}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-svc-price-${s.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Precio ({user.currency}) *
                          </label>
                          <input
                            id={`edit-svc-price-${s.id}`}
                            type="number"
                            min={0}
                            required
                            value={editServiceForm.price}
                            onChange={(e) =>
                              setEditServiceForm({
                                ...editServiceForm,
                                price: Number(e.target.value),
                              })
                            }
                            className={FIELD_CLASS}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`edit-svc-desc-${s.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Descripción
                          </label>
                          <input
                            id={`edit-svc-desc-${s.id}`}
                            type="text"
                            value={editServiceForm.description}
                            onChange={(e) =>
                              setEditServiceForm({
                                ...editServiceForm,
                                description: e.target.value,
                              })
                            }
                            className={FIELD_CLASS}
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`edit-svc-color-${s.id}`}
                            className="text-xs text-slate-600"
                          >
                            Color
                          </label>
                          <input
                            id={`edit-svc-color-${s.id}`}
                            type="color"
                            value={editServiceForm.color}
                            onChange={(e) =>
                              setEditServiceForm({
                                ...editServiceForm,
                                color: e.target.value,
                              })
                            }
                            className="h-7 w-10 rounded border border-slate-300 p-0.5"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingServiceId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={busyKey === `edit-service-${s.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                          >
                            {busyKey === `edit-service-${s.id}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            Guardar
                          </button>
                        </div>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <h3 className="font-bold text-slate-900">{s.name}</h3>
                        </div>
                        <span className="font-bold text-blue-600 shrink-0">
                          {formatCurrency(s.priceCents, user.currency)}
                        </span>
                      </div>
                      {s.description && (
                        <p className="mt-2 text-sm text-slate-600">
                          {s.description}
                        </p>
                      )}
                      <p className="mt-3 text-xs text-slate-500">
                        ⏱ {s.durationMin} min · {svcApptCount}{" "}
                        {svcApptCount === 1 ? "turno activo" : "turnos activos"}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      {/* Switch accesible Activo/Pausado (M11) */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={s.active}
                        disabled={busyKey === `toggle-service-${s.id}`}
                        onClick={() => handleToggleService(s)}
                        className="inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-60"
                      >
                        <span
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                            s.active ? "bg-emerald-500" : "bg-slate-300"
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                              s.active ? "translate-x-4.5" : "translate-x-1"
                            }`}
                          />
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            s.active ? "text-emerald-700" : "text-slate-500"
                          }`}
                        >
                          {s.active ? "Publicado" : "Pausado"}
                        </span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditService(s)}
                          className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
                          title="Editar servicio"
                          aria-label={`Editar servicio ${s.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmArchive({
                              kind: "service",
                              id: s.id,
                              name: s.name,
                              apptCount: svcApptCount,
                            })
                          }
                          className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          title="Archivar servicio"
                          aria-label={`Archivar servicio ${s.name}`}
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CLIENTS TAB (con scroll contenido solo en la lista) */}
        {tab === "clients" && (
          <div className="flex flex-col gap-5 flex-1 min-h-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Clientes</h1>
                <p className="text-sm text-slate-600">
                  Directorio de clientes y notas de seguimiento
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewClient((v) => !v)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Nuevo cliente
              </button>
            </div>

            {showNewClient && (
              <form
                onSubmit={handleCreateClient}
                className="shrink-0 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm space-y-4"
              >
                <h3 className="font-bold text-slate-900">Agregar cliente</h3>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="new-client-name"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Nombre completo *
                    </label>
                    <input
                      id="new-client-name"
                      type="text"
                      required
                      placeholder="Ej: Ana García"
                      value={clientForm.name}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, name: e.target.value })
                      }
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-client-phone"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Teléfono / WhatsApp
                    </label>
                    <input
                      id="new-client-phone"
                      type="tel"
                      placeholder="+54 9 11 1234-5678"
                      value={clientForm.phone}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, phone: e.target.value })
                      }
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-client-email"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Email
                    </label>
                    <input
                      id="new-client-email"
                      type="email"
                      placeholder="ana@ejemplo.com"
                      value={clientForm.email}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, email: e.target.value })
                      }
                      className={FIELD_CLASS}
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="new-client-notes"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Notas privadas (opcional)
                  </label>
                  <input
                    id="new-client-notes"
                    type="text"
                    placeholder="Preferencias, obra social, observaciones..."
                    value={clientForm.notes}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, notes: e.target.value })
                    }
                    className={FIELD_CLASS}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewClient(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={busyKey === "create-client"}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    {busyKey === "create-client" && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Guardar cliente
                  </button>
                </div>
              </form>
            )}

            <div className="relative max-w-md shrink-0">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <label htmlFor="client-search" className="sr-only">
                Buscar clientes
              </label>
              <input
                id="client-search"
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Buscar por nombre, email o teléfono..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-100 overflow-y-auto flex-1 min-h-0 max-h-[65vh] lg:max-h-none">
              {filteredClients.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">
                  No se encontraron clientes.
                </p>
              ) : (
                filteredClients.map((c) => {
                  const isEditing = editingClientId === c.id;
                  const apptCount = clientApptCounts.get(c.id) ?? 0;

                  if (isEditing) {
                    return (
                      <form
                        key={c.id}
                        onSubmit={(e) => handleUpdateClient(e, c.id)}
                        className="p-4 sm:p-5 bg-blue-50/40 space-y-3"
                      >
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label
                              htmlFor={`edit-client-name-${c.id}`}
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              Nombre completo *
                            </label>
                            <input
                              id={`edit-client-name-${c.id}`}
                              type="text"
                              required
                              value={editClientForm.name}
                              onChange={(e) =>
                                setEditClientForm({
                                  ...editClientForm,
                                  name: e.target.value,
                                })
                              }
                              className={FIELD_CLASS}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`edit-client-phone-${c.id}`}
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              Teléfono / WhatsApp
                            </label>
                            <input
                              id={`edit-client-phone-${c.id}`}
                              type="tel"
                              value={editClientForm.phone}
                              onChange={(e) =>
                                setEditClientForm({
                                  ...editClientForm,
                                  phone: e.target.value,
                                })
                              }
                              className={FIELD_CLASS}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`edit-client-email-${c.id}`}
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              Email
                            </label>
                            <input
                              id={`edit-client-email-${c.id}`}
                              type="email"
                              value={editClientForm.email}
                              onChange={(e) =>
                                setEditClientForm({
                                  ...editClientForm,
                                  email: e.target.value,
                                })
                              }
                              className={FIELD_CLASS}
                            />
                          </div>
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-client-notes-${c.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Notas privadas
                          </label>
                          <input
                            id={`edit-client-notes-${c.id}`}
                            type="text"
                            value={editClientForm.notes}
                            onChange={(e) =>
                              setEditClientForm({
                                ...editClientForm,
                                notes: e.target.value,
                              })
                            }
                            className={FIELD_CLASS}
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingClientId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={busyKey === `edit-client-${c.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                          >
                            {busyKey === `edit-client-${c.id}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            Guardar cambios
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={c.id}
                      className="p-4 sm:p-5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {[c.phone, c.email].filter(Boolean).join(" · ") ||
                            "Sin datos de contacto"}
                        </p>
                        {c.notes && (
                          <p className="text-xs text-slate-600 mt-1 italic">
                            “{c.notes}”
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                          {apptCount} {apptCount === 1 ? "turno" : "turnos"}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEditClient(c)}
                          className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
                          title="Editar cliente"
                          aria-label={`Editar a ${c.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmArchive({
                              kind: "client",
                              id: c.id,
                              name: c.name,
                              apptCount,
                            })
                          }
                          className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          title="Archivar cliente"
                          aria-label={`Archivar a ${c.name}`}
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === "settings" && (
          <div className="space-y-6 max-w-2xl">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Configuración del Negocio
              </h1>
              <p className="text-sm text-slate-600">
                Personalizá tu horario laboral, enlace público y datos visibles
                en tu página de reservas
              </p>
            </div>

            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-business-name"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Nombre del negocio
                  </label>
                  <input
                    id="settings-business-name"
                    type="text"
                    required
                    value={settingsForm.businessName}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        businessName: e.target.value,
                      })
                    }
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label
                    htmlFor="settings-profession"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Rubro / Especialidad
                  </label>
                  <input
                    id="settings-profession"
                    type="text"
                    required
                    value={settingsForm.profession}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        profession: e.target.value,
                      })
                    }
                    className={FIELD_CLASS}
                  />
                </div>

                {/* Enlace público editable (B4) */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="settings-slug"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Enlace público de reservas
                  </label>
                  <div className="flex items-center rounded-lg border border-slate-300 bg-slate-50 overflow-hidden focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20">
                    <span className="px-3 text-xs font-medium text-slate-500 select-none">
                      /book/
                    </span>
                    <input
                      id="settings-slug"
                      type="text"
                      required
                      value={settingsForm.slug}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          slug: slugify(e.target.value),
                        })
                      }
                      className="w-full bg-white px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Cambiar el nombre del negocio no modifica automáticamente
                    este link, así no se rompen los enlaces que ya compartiste.
                  </p>
                </div>

                {/* Selects de apertura y cierre (M5) */}
                <div>
                  <label
                    htmlFor="settings-start-hour"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Hora de apertura
                  </label>
                  <select
                    id="settings-start-hour"
                    value={settingsForm.workStartHour}
                    onChange={(e) => {
                      const nextStart = Number(e.target.value);
                      setSettingsForm((prev) => ({
                        ...prev,
                        workStartHour: nextStart,
                        workEndHour:
                          prev.workEndHour <= nextStart
                            ? Math.min(23, nextStart + 1)
                            : prev.workEndHour,
                      }));
                    }}
                    className={FIELD_CLASS}
                  >
                    {OPENING_HOURS.map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, "0")}:00 hs
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="settings-end-hour"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Hora de cierre
                  </label>
                  <select
                    id="settings-end-hour"
                    value={settingsForm.workEndHour}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        workEndHour: Number(e.target.value),
                      })
                    }
                    className={FIELD_CLASS}
                  >
                    {CLOSING_HOURS.filter(
                      (h) => h > settingsForm.workStartHour
                    ).map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, "0")}:00 hs
                      </option>
                    ))}
                  </select>
                </div>

                {/* Moneda con aclaración (B3) */}
                <div>
                  <label
                    htmlFor="settings-currency"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Moneda
                  </label>
                  <select
                    id="settings-currency"
                    value={settingsForm.currency}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        currency: e.target.value,
                      })
                    }
                    className={FIELD_CLASS}
                  >
                    <option value="ARS">ARS ($ Peso Argentino)</option>
                    <option value="USD">USD ($ Dólar)</option>
                    <option value="EUR">EUR (€ Euro)</option>
                    <option value="MXN">MXN ($ Peso Mexicano)</option>
                    <option value="CLP">CLP ($ Peso Chileno)</option>
                    <option value="UYU">UYU ($ Peso Uruguayo)</option>
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    Cambia el símbolo mostrado; no convierte precios ya
                    cargados.
                  </p>
                </div>

                {/* Zona horaria del negocio (C4) */}
                <div>
                  <label
                    htmlFor="settings-timezone"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Zona horaria
                  </label>
                  <select
                    id="settings-timezone"
                    value={settingsForm.timezone}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        timezone: e.target.value,
                      })
                    }
                    className={FIELD_CLASS}
                  >
                    {SUPPORTED_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selector circular de días laborales */}
                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
                    <span className="text-sm font-medium text-slate-800">
                      Días laborales
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        selectedSettingsDays.length === 0
                          ? "text-rose-600"
                          : "text-slate-500"
                      }`}
                    >
                      {formatWorkDaysSummary(selectedSettingsDays)}
                    </span>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between gap-2">
                    {WEEK_DAYS.map((day) => {
                      const isActive = selectedSettingsDays.includes(day.id);
                      return (
                        <button
                          key={day.id}
                          type="button"
                          title={day.full}
                          aria-label={day.full}
                          aria-pressed={isActive}
                          onClick={() => {
                            const nextDays = isActive
                              ? selectedSettingsDays.filter((d) => d !== day.id)
                              : [...selectedSettingsDays, day.id].sort(
                                  (a, b) => a - b
                                );
                            setSettingsForm({
                              ...settingsForm,
                              workDays: nextDays.join(","),
                            });
                          }}
                          className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold transition-all cursor-pointer ${
                            isActive
                              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30 scale-105"
                              : "bg-slate-200/80 text-slate-500 hover:bg-slate-300/80 hover:text-slate-700"
                          }`}
                        >
                          {day.letter}
                        </button>
                      );
                    })}
                  </div>
                  {selectedSettingsDays.length === 0 && (
                    <p className="mt-2.5 text-xs font-medium text-rose-600">
                      Elegí al menos un día laboral para poder guardar.
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={
                    busyKey === "save-settings" ||
                    selectedSettingsDays.length === 0
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {busyKey === "save-settings" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* Modal de confirmación de archivado de Cliente/Servicio (C2) */}
      {confirmArchive && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 shrink-0">
                <Archive className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="archive-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  ¿Archivar {confirmArchive.kind === "client" ? "cliente" : "servicio"}?
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Vas a archivar a <strong>{confirmArchive.name}</strong>.{" "}
                  {confirmArchive.apptCount > 0
                    ? `Tiene ${confirmArchive.apptCount} ${confirmArchive.apptCount === 1 ? "turno asociado" : "turnos asociados"}, pero su historial y tus ingresos cobrados se van a conservar intactos.`
                    : "Dejará de aparecer en tu lista activa."}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmArchive(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyKey === `archive-${confirmArchive.id}`}
                onClick={executeArchive}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {busyKey === `archive-${confirmArchive.id}` && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Sí, archivar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación de cancelación de turno (A5) */}
      {confirmCancelAppt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-appt-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 shrink-0">
                <XCircle className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="cancel-appt-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  ¿Cancelar este turno?
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Turno de <strong>{confirmCancelAppt.client.name}</strong> (
                  {confirmCancelAppt.service.name} ·{" "}
                  {formatDateTime(confirmCancelAppt.startTime, timeZone)}).
                  Podrás reactivarlo luego si cambia de planes.
                </p>
                {confirmCancelAppt.paymentStatus === "PAID" && (
                  <p className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                    Este turno figura como <strong>Cobrado</strong> (
                    {formatCurrency(confirmCancelAppt.priceCents, user.currency)}
                    ). Elegí si el pago se reembolsó o si se conserva en caja.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCancelAppt(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Volver
              </button>

              {confirmCancelAppt.paymentStatus === "PAID" ? (
                <>
                  <button
                    type="button"
                    disabled={busyKey === `appt-${confirmCancelAppt.id}`}
                    onClick={async () => {
                      const ok = await handleUpdateAppointment(
                        confirmCancelAppt.id,
                        { status: "CANCELLED" },
                        "Turno cancelado (ingreso conservado)"
                      );
                      if (ok) setConfirmCancelAppt(null);
                    }}
                    className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    Cancelar sin reembolso
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `appt-${confirmCancelAppt.id}`}
                    onClick={async () => {
                      const ok = await handleUpdateAppointment(
                        confirmCancelAppt.id,
                        { status: "CANCELLED", paymentStatus: "REFUNDED" },
                        "Turno cancelado y marcado como reembolsado"
                      );
                      if (ok) setConfirmCancelAppt(null);
                    }}
                    className="rounded-xl bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Cancelar y reembolsar
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={busyKey === `appt-${confirmCancelAppt.id}`}
                  onClick={async () => {
                    const ok = await handleUpdateAppointment(
                      confirmCancelAppt.id,
                      { status: "CANCELLED" },
                      "Turno cancelado"
                    );
                    if (ok) setConfirmCancelAppt(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Sí, cancelar turno
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast fijo accesible (M1) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-medium shadow-xl border ${
            toast.tone === "error"
              ? "bg-rose-600 text-white border-rose-700"
              : "bg-slate-900 text-white border-slate-800"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
