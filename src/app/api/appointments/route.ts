import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appointmentCreateSchema } from "@/lib/validators";
import {
  getLocalDateStr,
  getZonedDayBoundsUtc,
  hasTimeOverlap,
} from "@/lib/scheduling";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const paymentStatus = searchParams.get("paymentStatus");

  const appointments = await prisma.appointment.findMany({
    where: {
      userId: user.id,
      ...(status && status !== "ALL" ? { status } : {}),
      ...(paymentStatus && paymentStatus !== "ALL" ? { paymentStatus } : {}),
    },
    include: {
      service: true,
      client: true,
    },
    orderBy: { startTime: "desc" },
  });

  return NextResponse.json({ appointments });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = appointmentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos" },
      { status: 400 }
    );
  }

  const [service, client] = await Promise.all([
    prisma.service.findFirst({
      where: { id: parsed.data.serviceId, userId: user.id, archived: false },
    }),
    prisma.client.findFirst({
      where: { id: parsed.data.clientId, userId: user.id, archived: false },
    }),
  ]);

  if (!service || !client) {
    return NextResponse.json(
      { error: "Servicio o cliente no encontrado" },
      { status: 404 }
    );
  }

  const startTime = new Date(parsed.data.startTime);
  const endTime = new Date(startTime.getTime() + service.durationMin * 60_000);

  const dateStr = getLocalDateStr(startTime, user.timezone);
  const { dayStart, dayEnd } = getZonedDayBoundsUtc(dateStr, user.timezone);

  const sameDayAppointments = await prisma.appointment.findMany({
    where: {
      userId: user.id,
      status: { not: "CANCELLED" },
      startTime: { gte: dayStart, lte: dayEnd },
    },
    select: { startTime: true, endTime: true },
  });

  const conflict = sameDayAppointments.some((existing) =>
    hasTimeOverlap({ startTime, endTime }, existing)
  );

  if (conflict) {
    return NextResponse.json(
      { error: "Ya existe un turno agendado en ese horario" },
      { status: 409 }
    );
  }

  const appointment = await prisma.appointment.create({
    data: {
      userId: user.id,
      serviceId: service.id,
      clientId: client.id,
      startTime,
      endTime,
      status: parsed.data.status || "CONFIRMED",
      paymentStatus: parsed.data.paymentStatus || "UNPAID",
      paymentMethod: parsed.data.paymentMethod || null,
      priceCents: service.priceCents,
      notes: parsed.data.notes?.trim() || null,
    },
    include: {
      service: true,
      client: true,
    },
  });

  return NextResponse.json({ appointment }, { status: 201 });
}
