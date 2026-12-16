import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appointmentCreateSchema } from "@/lib/validators";
import { hasTimeOverlap } from "@/lib/scheduling";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const paymentStatus = searchParams.get("paymentStatus");

  const appointments = await prisma.appointment.findMany({
    where: {
      userId: session.userId,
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
  const session = await getSession();
  if (!session) {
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
      where: { id: parsed.data.serviceId, userId: session.userId },
    }),
    prisma.client.findFirst({
      where: { id: parsed.data.clientId, userId: session.userId },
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

  // Verificar superposición con otros turnos activos del profesional
  const dayStart = new Date(startTime);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(startTime);
  dayEnd.setHours(23, 59, 59, 999);

  const sameDayAppointments = await prisma.appointment.findMany({
    where: {
      userId: session.userId,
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
      userId: session.userId,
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
