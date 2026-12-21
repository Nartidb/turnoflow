import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateAvailableSlots,
  getZonedDayBoundsUtc,
  hasTimeOverlap,
  normalizePhone,
  parseWorkDays,
  zonedDateTimeToUtc,
} from "@/lib/scheduling";
import { publicBookingSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const dateStr = searchParams.get("date");
  const serviceId = searchParams.get("serviceId");

  const business = await prisma.user.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      businessName: true,
      slug: true,
      profession: true,
      currency: true,
      timezone: true,
      workStartHour: true,
      workEndHour: true,
      workDays: true,
      services: {
        where: { active: true, archived: false },
        orderBy: { priceCents: "asc" },
      },
    },
  });

  if (!business) {
    return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });
  }

  let availableSlots: string[] = [];

  if (dateStr && serviceId && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const selectedService = business.services.find((s) => s.id === serviceId);
    if (selectedService) {
      const { dayStart, dayEnd } = getZonedDayBoundsUtc(dateStr, business.timezone);

      const existingAppointments = await prisma.appointment.findMany({
        where: {
          userId: business.id,
          status: { not: "CANCELLED" },
          startTime: { gte: dayStart, lte: dayEnd },
        },
        select: { startTime: true, endTime: true },
      });

      availableSlots = generateAvailableSlots({
        dateStr,
        workStartHour: business.workStartHour,
        workEndHour: business.workEndHour,
        workDays: parseWorkDays(business.workDays),
        durationMin: selectedService.durationMin,
        timeZone: business.timezone,
        existingAppointments,
      });
    }
  }

  return NextResponse.json({
    business: {
      name: business.name,
      businessName: business.businessName,
      slug: business.slug,
      profession: business.profession,
      currency: business.currency,
      timezone: business.timezone,
      workStartHour: business.workStartHour,
      workEndHour: business.workEndHour,
      workDays: business.workDays,
      services: business.services,
    },
    availableSlots,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  // Rate limit por IP para evitar spam de reservas
  const ip = getClientIp(request);
  const rate = checkRateLimit(`booking:${slug}:${ip}`, 8, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Realizaste demasiados intentos. Esperá ${rate.retryAfterSec} segundos e intentá nuevamente.`,
      },
      { status: 429 }
    );
  }

  const business = await prisma.user.findUnique({ where: { slug } });
  if (!business) {
    return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });
  }

  const body = await request.json();

  // Honeypot anti-bots: si el campo oculto "website" viene completo, rechazar
  if (typeof body?.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ error: "Solicitud rechazada" }, { status: 400 });
  }

  const parsed = publicBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos" },
      { status: 400 }
    );
  }

  const service = await prisma.service.findFirst({
    where: {
      id: parsed.data.serviceId,
      userId: business.id,
      active: true,
      archived: false,
    },
  });

  if (!service) {
    return NextResponse.json({ error: "Servicio no disponible" }, { status: 404 });
  }

  const startTime = zonedDateTimeToUtc(
    parsed.data.date,
    parsed.data.time,
    business.timezone
  );
  const endTime = new Date(startTime.getTime() + service.durationMin * 60_000);

  if (startTime <= new Date()) {
    return NextResponse.json(
      { error: "No podés reservar un horario en el pasado" },
      { status: 400 }
    );
  }

  const { dayStart, dayEnd } = getZonedDayBoundsUtc(
    parsed.data.date,
    business.timezone
  );

  const sameDayAppointments = await prisma.appointment.findMany({
    where: {
      userId: business.id,
      status: { not: "CANCELLED" },
      startTime: { gte: dayStart, lte: dayEnd },
    },
    select: { startTime: true, endTime: true },
  });

  if (
    sameDayAppointments.some((existing) =>
      hasTimeOverlap({ startTime, endTime }, existing)
    )
  ) {
    return NextResponse.json(
      { error: "Ese horario acaba de ocuparse. Por favor elegí otro." },
      { status: 409 }
    );
  }

  const phoneTrimmed = parsed.data.clientPhone.trim();
  const phoneNormalized = normalizePhone(phoneTrimmed);
  const emailTrimmed = parsed.data.clientEmail?.trim().toLowerCase() || "";
  const nameTrimmed = parsed.data.clientName.trim();

  // Buscar cliente no archivado por email o teléfono normalizado
  const candidates = await prisma.client.findMany({
    where: {
      userId: business.id,
      archived: false,
      OR: [
        ...(emailTrimmed ? [{ email: emailTrimmed }] : []),
        ...(phoneNormalized ? [{ phoneNormalized }] : []),
        { phone: phoneTrimmed },
      ],
    },
  });

  // Evitar fusionar dos personas distintas que comparten teléfono si tienen nombre y email distintos
  const matchedClient = candidates.find((c) => {
    if (emailTrimmed && c.email?.toLowerCase() === emailTrimmed) return true;
    const sameFirstName =
      c.name.trim().toLowerCase().split(/\s+/)[0] ===
      nameTrimmed.toLowerCase().split(/\s+/)[0];
    return sameFirstName;
  });

  const client =
    matchedClient ??
    (await prisma.client.create({
      data: {
        userId: business.id,
        name: nameTrimmed,
        email: emailTrimmed || null,
        phone: phoneTrimmed,
        phoneNormalized: phoneNormalized || null,
      },
    }));

  const appointment = await prisma.appointment.create({
    data: {
      userId: business.id,
      serviceId: service.id,
      clientId: client.id,
      startTime,
      endTime,
      status: "PENDING",
      paymentStatus: "UNPAID",
      priceCents: service.priceCents,
      notes: parsed.data.notes?.trim() || "Reserva online",
    },
    include: {
      service: true,
      client: true,
    },
  });

  return NextResponse.json({ appointment }, { status: 201 });
}
