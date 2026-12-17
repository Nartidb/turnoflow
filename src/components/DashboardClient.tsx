"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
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
  Trash2,
  Pencil,
  Search,
  DollarSign,
} from "lucide-react";
import {
  formatCurrency,
  formatDateTime,
  PAYMENT_LABELS,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
} from "@/lib/format";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  businessName: string;
  slug: string;
  profession: string;
  currency: string;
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

function parseWorkDaysString(workDays: string): number[] {
  return workDays
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    .sort((a, b) => a - b);
}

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
  const [user, setUser] = useState<UserProfile>(initialUser);
  const [services, setServices] = useState<ServiceItem[]>(initialServices);
  const [clients, setClients] = useState<ClientItem[]>(initialClients);
  const [appointments, setAppointments] =
    useState<AppointmentItem[]>(initialAppointments);

  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtros
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [clientSearch, setClientSearch] = useState("");

  // Formularios
  const [showNewAppointment, setShowNewAppointment] = useState(false);
  const [apptForm, setApptForm] = useState({
    serviceId: initialServices[0]?.id || "",
    clientId: initialClients[0]?.id || "",
    date: new Date().toISOString().split("T")[0],
    time: "10:00",
    notes: "",
  });

  const [showNewService, setShowNewService] = useState(false);
  const [serviceForm, setServiceForm] = useState({
    name: "",
    description: "",
    durationMin: 45,
    price: 20000,
    color: "#2563eb",
  });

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

  const [settingsForm, setSettingsForm] = useState({
    businessName: initialUser.businessName,
    profession: initialUser.profession,
    currency: initialUser.currency,
    workStartHour: initialUser.workStartHour,
    workEndHour: initialUser.workEndHour,
    workDays: initialUser.workDays,
  });

  function showToast(msg: string) {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  }

  // Métricas calculadas
  const metrics = useMemo(() => {
    const activeAppts = appointments.filter((a) => a.status !== "CANCELLED");
    const paidCents = activeAppts
      .filter((a) => a.paymentStatus === "PAID")
      .reduce((acc, a) => acc + a.priceCents, 0);
    const unpaidCents = activeAppts
      .filter((a) => a.paymentStatus === "UNPAID")
      .reduce((acc, a) => acc + a.priceCents, 0);

    const now = new Date();
    const upcomingCount = activeAppts.filter(
      (a) => new Date(a.startTime) >= now && a.status !== "COMPLETED"
    ).length;

    // Ingresos por servicio (para el gráfico de barras)
    const revenueByService = new Map<
      string,
      { name: string; color: string; cents: number; count: number }
    >();
    for (const a of activeAppts) {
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
      unpaidCents,
      upcomingCount,
      totalClients: clients.length,
      serviceBreakdown,
      maxServiceCents,
    };
  }, [appointments, clients.length]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (paymentFilter !== "ALL" && a.paymentStatus !== paymentFilter)
        return false;
      return true;
    });
  }, [appointments, statusFilter, paymentFilter]);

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
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function handleCopyPublicLink() {
    const url = `${window.location.origin}/book/${user.slug}`;
    navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCreateAppointment(e: React.FormEvent) {
    e.preventDefault();
    const startTime = new Date(`${apptForm.date}T${apptForm.time}:00`);
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: apptForm.serviceId,
        clientId: apptForm.clientId,
        startTime: startTime.toISOString(),
        notes: apptForm.notes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(`⚠️ ${data.error || "No se pudo crear el turno"}`);
      return;
    }
    setAppointments((prev) => [data.appointment, ...prev]);
    setShowNewAppointment(false);
    setApptForm((f) => ({ ...f, notes: "" }));
    showToast("✅ Turno agendado correctamente");
  }

  async function handleUpdateAppointment(
    id: string,
    patch: { status?: string; paymentStatus?: string; paymentMethod?: string }
  ) {
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return;
    const data = await res.json();
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? data.appointment : a))
    );
    showToast("✅ Turno actualizado");
  }

  async function handleCreateService(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(serviceForm),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(`⚠️ ${data.error || "Error al crear servicio"}`);
      return;
    }
    setServices((prev) => [{ ...data.service, _count: { appointments: 0 } }, ...prev]);
    setShowNewService(false);
    setServiceForm({
      name: "",
      description: "",
      durationMin: 45,
      price: 20000,
      color: "#2563eb",
    });
    showToast("✅ Servicio creado");
  }

  async function handleToggleService(service: ServiceItem) {
    const res = await fetch(`/api/services/${service.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !service.active }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setServices((prev) =>
      prev.map((s) => (s.id === service.id ? { ...s, ...data.service } : s))
    );
  }

  async function handleDeleteService(id: string) {
    const res = await fetch(`/api/services/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setServices((prev) => prev.filter((s) => s.id !== id));
    showToast("Servicio eliminado");
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(clientForm),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(`⚠️ ${data.error || "Error al crear cliente"}`);
      return;
    }
    setClients((prev) => [{ ...data.client, _count: { appointments: 0 } }, ...prev]);
    setShowNewClient(false);
    setClientForm({ name: "", email: "", phone: "", notes: "" });
    showToast("✅ Cliente agregado");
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
    const res = await fetch(`/api/clients/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editClientForm),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(`⚠️ ${data.error || "Error al actualizar cliente"}`);
      return;
    }
    setClients((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...data.client } : c))
    );
    setAppointments((prev) =>
      prev.map((a) =>
        a.clientId === id ? { ...a, client: { ...a.client, ...data.client } } : a
      )
    );
    setEditingClientId(null);
    showToast("✅ Cliente actualizado");
  }

  async function handleDeleteClient(id: string) {
    const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setClients((prev) => prev.filter((c) => c.id !== id));
    if (editingClientId === id) setEditingClientId(null);
    showToast("Cliente eliminado");
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settingsForm),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(`⚠️ ${data.error || "No se pudo guardar"}`);
      return;
    }
    setUser(data.user);
    showToast("✅ Configuración guardada");
  }

  const navItems: { key: TabKey; label: string; icon: typeof LayoutDashboard }[] = [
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
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5 font-bold text-lg">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <CalendarCheck className="h-4 w-4" />
              </span>
              <span>
                Turno<span className="text-blue-600">Flow</span>
              </span>
            </Link>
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

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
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
            <p className="text-xs font-medium text-slate-900 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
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
        {feedback && (
          <div className="mb-5 shrink-0 rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
            {feedback}
          </div>
        )}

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
              <button
                type="button"
                onClick={() => {
                  setTab("appointments");
                  setShowNewAppointment(true);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Nuevo turno
              </button>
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
                  Pagos confirmados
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
                <p className="mt-1 text-xs text-slate-500">En agenda activa</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>Clientes registrados</span>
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
                    Todavía no hay turnos registrados.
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

              {/* Últimos / próximos turnos */}
              <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Agenda reciente
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab("appointments")}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Ver todos →
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {appointments.slice(0, 6).map((a) => (
                    <div
                      key={a.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {a.client.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {a.service.name} · {formatDateTime(a.startTime)}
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
                          {PAYMENT_LABELS[a.paymentStatus] || a.paymentStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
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
                  Gestioná tu agenda y registrá los pagos de cada sesión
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
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Cliente
                    </label>
                    <select
                      required
                      value={apptForm.clientId}
                      onChange={(e) =>
                        setApptForm({ ...apptForm, clientId: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Servicio
                    </label>
                    <select
                      required
                      value={apptForm.serviceId}
                      onChange={(e) =>
                        setApptForm({ ...apptForm, serviceId: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Fecha
                    </label>
                    <input
                      type="date"
                      required
                      value={apptForm.date}
                      onChange={(e) =>
                        setApptForm({ ...apptForm, date: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hora
                    </label>
                    <input
                      type="time"
                      required
                      value={apptForm.time}
                      onChange={(e) =>
                        setApptForm({ ...apptForm, time: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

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
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Guardar turno
                  </button>
                </div>
              </form>
            )}

            {/* Filters */}
            <div className="flex flex-wrap gap-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700"
              >
                <option value="ALL">Todos los estados</option>
                <option value="PENDING">Pendientes</option>
                <option value="CONFIRMED">Confirmados</option>
                <option value="COMPLETED">Completados</option>
                <option value="CANCELLED">Cancelados</option>
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700"
              >
                <option value="ALL">Todos los pagos</option>
                <option value="UNPAID">Sin cobrar</option>
                <option value="PAID">Cobrados</option>
              </select>
            </div>

            {/* Appointments list */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="divide-y divide-slate-100">
                {filteredAppointments.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No hay turnos que coincidan con estos filtros.
                  </p>
                ) : (
                  filteredAppointments.map((a) => (
                    <div
                      key={a.id}
                      className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-1 h-3 w-3 rounded-full shrink-0"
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
                              {PAYMENT_LABELS[a.paymentStatus] || a.paymentStatus}
                              {a.paymentMethod
                                ? ` · ${PAYMENT_METHOD_LABELS[a.paymentMethod] || a.paymentMethod}`
                                : ""}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 mt-0.5">
                            {a.service.name} ·{" "}
                            <span className="font-medium text-slate-800">
                              {formatDateTime(a.startTime)}
                            </span>{" "}
                            ·{" "}
                            <span className="font-semibold text-blue-600">
                              {formatCurrency(a.priceCents, user.currency)}
                            </span>
                          </p>
                          {a.notes && (
                            <p className="text-xs text-slate-500 mt-1">{a.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {a.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateAppointment(a.id, { status: "CONFIRMED" })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirmar
                          </button>
                        )}
                        {a.status !== "COMPLETED" && a.status !== "CANCELLED" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateAppointment(a.id, { status: "COMPLETED" })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Completar
                          </button>
                        )}
                        {a.paymentStatus === "UNPAID" && a.status !== "CANCELLED" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateAppointment(a.id, {
                                paymentStatus: "PAID",
                                paymentMethod: "TRANSFER",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            Marcar cobrado
                          </button>
                        )}
                        {a.status !== "CANCELLED" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateAppointment(a.id, { status: "CANCELLED" })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancelar
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* SERVICES TAB */}
        {tab === "services" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Servicios</h1>
                <p className="text-sm text-slate-600">
                  Los servicios activos se muestran en tu página pública de reservas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewService((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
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
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nombre
                    </label>
                    <input
                      type="text"
                      required
                      value={serviceForm.name}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, name: e.target.value })
                      }
                      placeholder="Ej: Sesión Individual"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Duración (min)
                    </label>
                    <input
                      type="number"
                      min={15}
                      step={15}
                      required
                      value={serviceForm.durationMin}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          durationMin: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Precio ({user.currency})
                    </label>
                    <input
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Descripción
                    </label>
                    <input
                      type="text"
                      value={serviceForm.description}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          description: e.target.value,
                        })
                      }
                      placeholder="Breve detalle visible para el cliente"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Color
                    </label>
                    <input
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
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Guardar servicio
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {services.map((s) => (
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
                      <span className="font-bold text-blue-600">
                        {formatCurrency(s.priceCents, user.currency)}
                      </span>
                    </div>
                    {s.description && (
                      <p className="mt-2 text-sm text-slate-600">{s.description}</p>
                    )}
                    <p className="mt-3 text-xs text-slate-500">
                      ⏱ {s.durationMin} min · {s._count?.appointments ?? 0} turnos
                      históricos
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleToggleService(s)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                        s.active
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }`}
                    >
                      {s.active ? "Activo" : "Pausado"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteService(s.id)}
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                      title="Eliminar servicio"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CLIENTS TAB */}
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
                  <input
                    type="text"
                    required
                    placeholder="Nombre completo *"
                    value={clientForm.name}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, name: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="tel"
                    placeholder="Teléfono / WhatsApp"
                    value={clientForm.phone}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, phone: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    value={clientForm.email}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, email: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Notas privadas (opcional)"
                  value={clientForm.notes}
                  onChange={(e) =>
                    setClientForm({ ...clientForm, notes: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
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
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Guardar cliente
                  </button>
                </div>
              </form>
            )}

            <div className="relative max-w-md shrink-0">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Buscar por nombre, email o teléfono..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-500"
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
                  const apptCount = c._count?.appointments ?? 0;

                  if (isEditing) {
                    return (
                      <form
                        key={c.id}
                        onSubmit={(e) => handleUpdateClient(e, c.id)}
                        className="p-4 sm:p-5 bg-blue-50/40 space-y-3"
                      >
                        <div className="grid gap-3 sm:grid-cols-3">
                          <input
                            type="text"
                            required
                            placeholder="Nombre completo *"
                            value={editClientForm.name}
                            onChange={(e) =>
                              setEditClientForm({
                                ...editClientForm,
                                name: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                          />
                          <input
                            type="tel"
                            placeholder="Teléfono / WhatsApp"
                            value={editClientForm.phone}
                            onChange={(e) =>
                              setEditClientForm({
                                ...editClientForm,
                                phone: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                          />
                          <input
                            type="email"
                            placeholder="Email"
                            value={editClientForm.email}
                            onChange={(e) =>
                              setEditClientForm({
                                ...editClientForm,
                                email: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                          />
                        </div>
                        <input
                          type="text"
                          placeholder="Notas privadas (opcional)"
                          value={editClientForm.notes}
                          onChange={(e) =>
                            setEditClientForm({
                              ...editClientForm,
                              notes: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                        />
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
                            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                          >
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
                          onClick={() => handleDeleteClient(c.id)}
                          className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          title="Eliminar cliente"
                          aria-label={`Eliminar a ${c.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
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
                Personalizá tu horario laboral y datos visibles en tu página de reservas
              </p>
            </div>

            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Nombre del negocio
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.businessName}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        businessName: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Rubro / Especialidad
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.profession}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        profession: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Hora de apertura (0–23)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={22}
                    value={settingsForm.workStartHour}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        workStartHour: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Hora de cierre (0–23)
                  </label>
                  <input
                    type="number"
                    min={6}
                    max={23}
                    value={settingsForm.workEndHour}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        workEndHour: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Moneda
                  </label>
                  <select
                    value={settingsForm.currency}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, currency: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="ARS">ARS ($ Peso Argentino)</option>
                    <option value="USD">USD ($ Dólar)</option>
                    <option value="EUR">EUR (€ Euro)</option>
                    <option value="MXN">MXN ($ Peso Mexicano)</option>
                    <option value="CLP">CLP ($ Peso Chileno)</option>
                    <option value="UYU">UYU ($ Peso Uruguayo)</option>
                  </select>
                </div>

                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
                    <span className="text-sm font-medium text-slate-800">
                      Días laborales
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {formatWorkDaysSummary(
                        parseWorkDaysString(settingsForm.workDays)
                      )}
                    </span>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between gap-2">
                    {WEEK_DAYS.map((day) => {
                      const selectedDays = parseWorkDaysString(
                        settingsForm.workDays
                      );
                      const isActive = selectedDays.includes(day.id);
                      return (
                        <button
                          key={day.id}
                          type="button"
                          title={day.full}
                          aria-label={day.full}
                          aria-pressed={isActive}
                          onClick={() => {
                            const nextDays = isActive
                              ? selectedDays.filter((d) => d !== day.id)
                              : [...selectedDays, day.id].sort((a, b) => a - b);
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
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
