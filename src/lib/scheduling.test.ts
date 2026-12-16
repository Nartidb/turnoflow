import { describe, expect, it } from "vitest";
import {
  generateAvailableSlots,
  hasTimeOverlap,
  parseWorkDays,
  slugify,
} from "./scheduling";

describe("scheduling utilities", () => {
  it("detects overlapping time intervals correctly", () => {
    const a = {
      startTime: new Date("2026-12-20T10:00:00"),
      endTime: new Date("2026-12-20T11:00:00"),
    };
    const overlapping = {
      startTime: new Date("2026-12-20T10:30:00"),
      endTime: new Date("2026-12-20T11:30:00"),
    };
    const adjacent = {
      startTime: new Date("2026-12-20T11:00:00"),
      endTime: new Date("2026-12-20T12:00:00"),
    };

    expect(hasTimeOverlap(a, overlapping)).toBe(true);
    expect(hasTimeOverlap(a, adjacent)).toBe(false);
  });

  it("parses valid work days from comma-separated string", () => {
    expect(parseWorkDays("1, 2, 3, 4, 5")).toEqual([1, 2, 3, 4, 5]);
    expect(parseWorkDays("0,6,99,-1,abc")).toEqual([0, 6]);
  });

  it("returns empty slots on non-working days", () => {
    // 2026-12-20 es domingo (día 0)
    const slots = generateAvailableSlots({
      dateStr: "2026-12-20",
      workStartHour: 9,
      workEndHour: 12,
      workDays: [1, 2, 3, 4, 5],
      durationMin: 60,
      existingAppointments: [],
      now: new Date("2026-12-19T08:00:00"),
    });
    expect(slots).toEqual([]);
  });

  it("excludes slots that conflict with existing appointments", () => {
    // 2026-12-21 es lunes (día 1)
    const slots = generateAvailableSlots({
      dateStr: "2026-12-21",
      workStartHour: 9,
      workEndHour: 12,
      workDays: [1, 2, 3, 4, 5],
      durationMin: 60,
      stepMin: 60,
      existingAppointments: [
        {
          startTime: new Date(2026, 11, 21, 10, 0, 0, 0),
          endTime: new Date(2026, 11, 21, 11, 0, 0, 0),
        },
      ],
      now: new Date(2026, 11, 20, 8, 0, 0, 0),
    });

    expect(slots).toEqual(["09:00", "11:00"]);
  });

  it("slugifies business names with accents and special characters", () => {
    expect(slugify("Estudio Aura & Kinesiología!")).toBe(
      "estudio-aura-kinesiologia"
    );
  });
});
