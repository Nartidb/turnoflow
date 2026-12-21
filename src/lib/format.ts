import { DEFAULT_TIMEZONE, getLocalDateStr } from "./scheduling";

export function formatCurrency(cents: number, currency = "ARS"): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `$${amount.toLocaleString("es-AR")}`;
  }
}

export function formatDateTime(
  dateInput: Date | string,
  timeZone = DEFAULT_TIMEZONE
): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const currentYear = Number(getLocalDateStr(new Date(), timeZone).slice(0, 4));
  const dateYear = Number(getLocalDateStr(date, timeZone).slice(0, 4));
  const includeYear = dateYear !== currentYear;

  return new Intl.DateTimeFormat("es-AR", {
    timeZone,
    weekday: "short",
    day: "2-digit",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatTime(
  dateInput: Date | string,
  timeZone = DEFAULT_TIMEZONE
): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("es-AR", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Formatea una fecha calendario YYYY-MM-DD a texto legible en español
 * (ej. "Martes 22 de diciembre").
 */
export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const utcMidday = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const currentYear = new Date().getFullYear();
  const formatted = new Intl.DateTimeFormat("es-AR", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(y !== currentYear ? { year: "numeric" } : {}),
  }).format(utcMidday);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

/**
 * Etiqueta de grupo de día ("Hoy", "Mañana", "Ayer", o "Lun 22 dic").
 */
export function formatDayGroupLabel(
  dateStr: string,
  timeZone = DEFAULT_TIMEZONE
): string {
  const now = new Date();
  const todayStr = getLocalDateStr(now, timeZone);
  const tomorrow = new Date(now.getTime() + 86_400_000);
  const tomorrowStr = getLocalDateStr(tomorrow, timeZone);
  const yesterday = new Date(now.getTime() - 86_400_000);
  const yesterdayStr = getLocalDateStr(yesterday, timeZone);

  if (dateStr === todayStr) return "Hoy";
  if (dateStr === tomorrowStr) return "Mañana";
  if (dateStr === yesterdayStr) return "Ayer";

  return formatReadableDate(dateStr);
}

export const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmado",
  COMPLETED: "Completado",
  CANCELLED: "Cancelado",
};

export const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: "Sin cobrar",
  PAID: "Cobrado",
  REFUNDED: "Reembolsado",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Efectivo",
  TRANSFER: "Transferencia",
  CARD: "Tarjeta",
  MERCADOPAGO: "Mercado Pago",
};
