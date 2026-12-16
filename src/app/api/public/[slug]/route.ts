import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateAvailableSlots,
  hasTimeOverlap,
  parseWorkDays,
} from "@/lib/scheduling";
import { publicBookingSchema } from "@/lib/validators";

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
      workStartHour: true,
      workEndHour: true,
      workDays: true,
      services: {
        where: { active: true },
        orderBy: { priceCents: "asc" },
      },
    },
  });

  if (!business) {
    return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });
  }

  let availableSlots: string[] = [];

  if (dateStr && serviceId) {
    const selectedService = business.services.find((s) => s.id === serviceId);
    if (selectedService) {
      const [year, month, day] = dateStr.split("-").map(Number);
      if (year && month && day) {
        const dayStart = new Date(year, month - 1, day, 0, 0, 0, 0);
        const dayEnd = new Date(year, month - 1, day, 23, 59, 59, 999);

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
          existingAppointments,
        });
      }
    }
  }

  return NextResponse.json({
    business: {
      name: business.name,
      businessName: business.businessName,
      slug: business.slug,
      profession: business.profession,
      currency: business.currency,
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
  const business = await prisma.user.findUnique({ where: { slug } });
  if (!business) {
    return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = publicBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos" },
      { status: 400 }
    );
  }

  const service = await prisma.service.findFirst({
    where: { id: parsed.data.serviceId, userId: business.id, active: true },
  });

  if (!service) {
    return NextResponse.json({ error: "Servicio no disponible" }, { status: 404 });
  }

  const [year, month, day] = parsed.data.date.split("-").map(Number);
  const [hour, minute] = parsed.data.time.split(":").map(Number);
  const startTime = new Date(year, month - 1, day, hour, minute, 0, 0);
  const endTime = new Date(startTime.getTime() + service.durationMin * 60_000);

  if (startTime <= new Date()) {
    return NextResponse.json(
      { error: "No podés reservar un horario en el pasado" },
      { status: 400 }
    );
  }

  const dayStart = new Date(year, month - 1, day, 0, 0, 0, 0);
  const dayEnd = new Date(year, month - 1, day, 23, 59, 59, 999);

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

  // Reutilizar cliente existente por email o teléfono, o crear uno nuevo
  const existingClient = await prisma.client.findFirst({
    where: {
      userId: business.id,
      OR: [
        ...(parsed.data.clientEmail
          ? [{ email: parsed.data.clientEmail.trim() }]
          : []),
        { phone: parsed.data.clientPhone.trim() },
      ],
    },
  });

  const client =
    existingClient ??
    (await prisma.client.create({
      data: {
        userId: business.id,
        name: parsed.data.clientName.trim(),
        email: parsed.data.clientEmail?.trim() || null,
        phone: parsed.data.clientPhone.trim(),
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
