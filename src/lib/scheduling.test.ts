import { describe, expect, it } from "vitest";
import {
  generateAvailableSlots,
  getBusinessInitials,
  getDayOfWeekForDateStr,
  hasTimeOverlap,
  normalizePhone,
  parseWorkDays,
  slugify,
  zonedDateTimeToUtc,
} from "./scheduling";
import {
  publicBookingSchema,
  registerSchema,
  serviceSchema,
  settingsSchema,
} from "./validators";

describe("scheduling utilities", () => {
  it("detects overlapping time intervals correctly", () => {
    const a = {
      startTime: new Date("2026-12-20T10:00:00Z"),
      endTime: new Date("2026-12-20T11:00:00Z"),
    };
    const overlapping = {
      startTime: new Date("2026-12-20T10:30:00Z"),
      endTime: new Date("2026-12-20T11:30:00Z"),
    };
    const adjacent = {
      startTime: new Date("2026-12-20T11:00:00Z"),
      endTime: new Date("2026-12-20T12:00:00Z"),
    };

    expect(hasTimeOverlap(a, overlapping)).toBe(true);
    expect(hasTimeOverlap(a, adjacent)).toBe(false);
  });

  it("parses valid work days from comma-separated string", () => {
    expect(parseWorkDays("1, 2, 3, 4, 5")).toEqual([1, 2, 3, 4, 5]);
    expect(parseWorkDays("0,6,99,-1,abc")).toEqual([0, 6]);
  });

  it("converts Buenos Aires wall-clock time to exact UTC regardless of server TZ", () => {
    // 2026-12-21 10:00 en Buenos Aires (UTC-3) == 13:00:00Z
    const utc = zonedDateTimeToUtc(
      "2026-12-21",
      "10:00",
      "America/Argentina/Buenos_Aires"
    );
    expect(utc.toISOString()).toBe("2026-12-21T13:00:00.000Z");
    expect(getDayOfWeekForDateStr("2026-12-21")).toBe(1); // Lunes
  });

  it("returns empty slots on non-working days", () => {
    // 2026-12-20 es domingo (día 0)
    const slots = generateAvailableSlots({
      dateStr: "2026-12-20",
      workStartHour: 9,
      workEndHour: 12,
      workDays: [1, 2, 3, 4, 5],
      durationMin: 60,
      timeZone: "America/Argentina/Buenos_Aires",
      existingAppointments: [],
      now: new Date("2026-12-19T11:00:00Z"),
    });
    expect(slots).toEqual([]);
  });

  it("excludes slots that conflict with existing appointments in business timezone", () => {
    // 2026-12-21 es lunes (día 1). Turno 10:00-11:00 AR == 13:00-14:00 UTC
    const slots = generateAvailableSlots({
      dateStr: "2026-12-21",
      workStartHour: 9,
      workEndHour: 12,
      workDays: [1, 2, 3, 4, 5],
      durationMin: 60,
      stepMin: 60,
      timeZone: "America/Argentina/Buenos_Aires",
      existingAppointments: [
        {
          startTime: new Date("2026-12-21T13:00:00.000Z"),
          endTime: new Date("2026-12-21T14:00:00.000Z"),
        },
      ],
      now: new Date("2026-12-20T11:00:00.000Z"),
    });

    expect(slots).toEqual(["09:00", "11:00"]);
  });

  it("slugifies business names, normalizes phones and extracts initials", () => {
    expect(slugify("Estudio Aura & Kinesiología!")).toBe(
      "estudio-aura-kinesiologia"
    );
    expect(normalizePhone("+54 9 11 5542-1980")).toBe("5491155421980");
    expect(getBusinessInitials("Estudio Aura")).toBe("EA");
    expect(getBusinessInitials("Barbería")).toBe("BA");
  });
});

describe("validators (Spanish errors & edge cases)", () => {
  it("allows empty optional profession during registration (C1)", () => {
    const res = registerSchema.safeParse({
      name: "Martín López",
      email: "martin@ejemplo.com",
      password: "secret123",
      businessName: "Consultorio Vital",
      profession: "",
    });
    expect(res.success).toBe(true);
  });

  it("returns Spanish error messages for settings and services (A1)", () => {
    const badSettings = settingsSchema.safeParse({
      businessName: "Estudio Aura",
      profession: "Kinesiología",
      currency: "ARS",
      workStartHour: 9,
      workEndHour: 19,
      workDays: "",
    });
    expect(badSettings.success).toBe(false);
    if (!badSettings.success) {
      expect(badSettings.error.issues[0].message).toContain("día laboral");
    }

    const badService = serviceSchema.safeParse({
      name: "Sesión",
      durationMin: 10,
      price: 5000,
    });
    expect(badService.success).toBe(false);
    if (!badService.success) {
      expect(badService.error.issues[0].message).toContain("15 minutos");
    }
  });

  it("rejects invalid phone strings like 'aaaaaa' (B6)", () => {
    const badPhone = publicBookingSchema.safeParse({
      serviceId: "svc_1",
      date: "2026-12-22",
      time: "10:00",
      clientName: "Ana García",
      clientPhone: "aaaaaa",
    });
    expect(badPhone.success).toBe(false);
  });
});
