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
  existingAppointments: TimeRange[];
  now?: Date;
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
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
}

/**
 * Genera los horarios disponibles (formato HH:mm) para una fecha y servicio dados.
 */
export function generateAvailableSlots(config: SlotConfig): string[] {
  const {
    dateStr,
    workStartHour,
    workEndHour,
    workDays,
    durationMin,
    stepMin = 30,
    existingAppointments,
    now = new Date(),
  } = config;

  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return [];

  const targetDate = new Date(year, month - 1, day);
  if (!workDays.includes(targetDate.getDay())) {
    return [];
  }

  const slots: string[] = [];
  const startMinutes = workStartHour * 60;
  const endMinutes = workEndHour * 60;

  for (let m = startMinutes; m + durationMin <= endMinutes; m += stepMin) {
    const hour = Math.floor(m / 60);
    const minute = m % 60;
    const slotStart = new Date(year, month - 1, day, hour, minute, 0, 0);
    const slotEnd = new Date(slotStart.getTime() + durationMin * 60_000);

    // No permitir reservar en el pasado
    if (slotStart <= now) continue;

    const conflicts = existingAppointments.some((appt) =>
      hasTimeOverlap({ startTime: slotStart, endTime: slotEnd }, appt)
    );

    if (!conflicts) {
      const hh = String(hour).padStart(2, "0");
      const mm = String(minute).padStart(2, "0");
      slots.push(`${hh}:${mm}`);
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
