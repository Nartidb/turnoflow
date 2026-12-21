export const DEFAULT_TIMEZONE = "America/Argentina/Buenos_Aires";

export const SUPPORTED_TIMEZONES = [
  { value: "America/Argentina/Buenos_Aires", label: "Argentina (UTC-3)" },
  { value: "America/Montevideo", label: "Uruguay (UTC-3)" },
  { value: "America/Santiago", label: "Chile (UTC-3 / UTC-4)" },
  { value: "America/Bogota", label: "Colombia / Perú (UTC-5)" },
  { value: "America/Mexico_City", label: "México Centro (UTC-6)" },
  { value: "Europe/Madrid", label: "España (UTC+1 / UTC+2)" },
  { value: "UTC", label: "UTC" },
];

export interface TimeRange {
  startTime: Date;
  endTime: Date;
}

export interface SlotConfig {
  dateStr: string; // YYYY-MM-DD
  workStartHour: number;
  workEndHour: number;
  workDays: number[]; // 0=Dom, 1=Lun ... 6=Sab
  durationMin: number;
  stepMin?: number;
  timeZone?: string;
  existingAppointments: TimeRange[];
  now?: Date;
}

/**
 * Obtiene el día de la semana (0=Dom..6=Sáb) para una fecha calendario YYYY-MM-DD
 * sin depender de la zona horaria del servidor.
 */
export function getDayOfWeekForDateStr(dateStr: string): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return -1;
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();
}

/**
 * Calcula el desplazamiento (en ms) entre UTC y la hora de pared en `timeZone` para un instante dado.
 */
function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const parts = dtf.formatToParts(date);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") {
      map[p.type] = Number(p.value);
    }
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const asUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    hour,
    map.minute,
    map.second
  );
  return asUtc - date.getTime();
}

/**
 * Convierte una fecha ("YYYY-MM-DD") y hora ("HH:mm") en la zona horaria del negocio
 * a un objeto Date exacto en UTC. Funciona igual en local o en servidores UTC (Vercel).
 */
export function zonedDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone = DEFAULT_TIMEZONE
): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);
  const wallClockUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  // Dos pasadas para exactitud incluso alrededor de cambios DST
  const guess = new Date(wallClockUtc);
  const offset1 = getTimeZoneOffsetMs(guess, timeZone);
  const adjusted = new Date(wallClockUtc - offset1);
  const offset2 = getTimeZoneOffsetMs(adjusted, timeZone);
  return new Date(wallClockUtc - offset2);
}

/**
 * Devuelve los límites UTC [dayStart, dayEnd] correspondientes al día completo `dateStr`
 * en la zona horaria del negocio.
 */
export function getZonedDayBoundsUtc(
  dateStr: string,
  timeZone = DEFAULT_TIMEZONE
): { dayStart: Date; dayEnd: Date } {
  const dayStart = zonedDateTimeToUtc(dateStr, "00:00", timeZone);
  const dayEnd = new Date(
    zonedDateTimeToUtc(dateStr, "23:59", timeZone).getTime() + 59_999
  );
  return { dayStart, dayEnd };
}

/**
 * Devuelve la fecha YYYY-MM-DD en la zona horaria indicada (o la local del navegador).
 * Evita el bug de toISOString().split("T")[0] después de las 21:00 en UTC-3.
 */
export function getLocalDateStr(date = new Date(), timeZone?: string): string {
  if (timeZone) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  }

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Extrae hora y fecha (YYYY-MM-DD, HH:mm) de un Date en una zona horaria específica.
 */
export function getZonedDateAndTime(
  dateInput: Date | string,
  timeZone = DEFAULT_TIMEZONE
): { dateStr: string; timeStr: string; hour: number; minute: number; dayOfWeek: number } {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);

  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const dateStr = `${y}-${m}-${d}`;
  const timeStr = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  return {
    dateStr,
    timeStr,
    hour,
    minute,
    dayOfWeek: getDayOfWeekForDateStr(dateStr),
  };
}

/**
 * Verifica si dos intervalos de tiempo [aStart, aEnd) y [bStart, bEnd) se superponen.
 */
export function hasTimeOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

/**
 * Parsea la cadena de días laborales "1,2,3,4,5" a un array de números.
 */
export function parseWorkDays(workDaysStr: string): number[] {
  return workDaysStr
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    .sort((a, b) => a - b);
}

/**
 * Genera los horarios disponibles (formato HH:mm) para una fecha y servicio dados,
 * respetando la zona horaria del negocio.
 */
export function generateAvailableSlots(config: SlotConfig): string[] {
  const {
    dateStr,
    workStartHour,
    workEndHour,
    workDays,
    durationMin,
    stepMin = 30,
    timeZone = DEFAULT_TIMEZONE,
    existingAppointments,
    now = new Date(),
  } = config;

  const dayOfWeek = getDayOfWeekForDateStr(dateStr);
  if (dayOfWeek < 0 || !workDays.includes(dayOfWeek)) {
    return [];
  }

  const slots: string[] = [];
  const startMinutes = workStartHour * 60;
  const endMinutes = workEndHour * 60;

  for (let m = startMinutes; m + durationMin <= endMinutes; m += stepMin) {
    const hour = Math.floor(m / 60);
    const minute = m % 60;
    const hh = String(hour).padStart(2, "0");
    const mm = String(minute).padStart(2, "0");
    const timeStr = `${hh}:${mm}`;

    const slotStart = zonedDateTimeToUtc(dateStr, timeStr, timeZone);
    const slotEnd = new Date(slotStart.getTime() + durationMin * 60_000);

    // No permitir reservar en el pasado
    if (slotStart <= now) continue;

    const conflicts = existingAppointments.some((appt) =>
      hasTimeOverlap({ startTime: slotStart, endTime: slotEnd }, appt)
    );

    if (!conflicts) {
      slots.push(timeStr);
    }
  }

  return slots;
}

/**
 * Convierte un nombre de negocio en un slug seguro para URLs.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/**
 * Normaliza un teléfono extrayendo solo sus dígitos para evitar clientes duplicados.
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

/**
 * Obtiene las iniciales reales de un negocio (ej. "Estudio Aura" -> "EA").
 */
export function getBusinessInitials(businessName: string): string {
  const words = businessName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "TF";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
