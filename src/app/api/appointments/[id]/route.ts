import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appointmentUpdateSchema } from "@/lib/validators";
import {
  getLocalDateStr,
  getZonedDayBoundsUtc,
  hasTimeOverlap,
} from "@/lib/scheduling";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.appointment.findFirst({
    where: { id, userId: user.id },
    include: { service: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Turno no encontrado" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = appointmentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos" },
      { status: 400 }
    );
  }

  let nextStartTime: Date | undefined;
  let nextEndTime: Date | undefined;
  let nextPriceCents: number | undefined;
  let durationMin = existing.service.durationMin;

  if (parsed.data.serviceId && parsed.data.serviceId !== existing.serviceId) {
    const targetService = await prisma.service.findFirst({
      where: { id: parsed.data.serviceId, userId: user.id, archived: false },
    });
    if (!targetService) {
      return NextResponse.json(
        { error: "Servicio no encontrado" },
        { status: 404 }
      );
    }
    durationMin = targetService.durationMin;
    nextPriceCents = targetService.priceCents;
  }

  const targetStatus = parsed.data.status ?? existing.status;
  const isRescheduling =
    parsed.data.startTime !== undefined ||
    parsed.data.serviceId !== undefined ||
    (existing.status === "CANCELLED" && targetStatus !== "CANCELLED");

  if (parsed.data.startTime !== undefined) {
    nextStartTime = new Date(parsed.data.startTime);
    nextEndTime = new Date(nextStartTime.getTime() + durationMin * 60_000);
  } else if (parsed.data.serviceId !== undefined) {
    nextStartTime = existing.startTime;
    nextEndTime = new Date(existing.startTime.getTime() + durationMin * 60_000);
  }

  // Verificar conflicto si se reprograma o se reactiva un turno cancelado
  if (isRescheduling && targetStatus !== "CANCELLED") {
    const checkStart = nextStartTime ?? existing.startTime;
    const checkEnd = nextEndTime ?? existing.endTime;
    const dateStr = getLocalDateStr(checkStart, user.timezone);
    const { dayStart, dayEnd } = getZonedDayBoundsUtc(dateStr, user.timezone);

    const sameDayAppointments = await prisma.appointment.findMany({
      where: {
        userId: user.id,
        id: { not: id },
        status: { not: "CANCELLED" },
        startTime: { gte: dayStart, lte: dayEnd },
      },
      select: { startTime: true, endTime: true },
    });

    if (
      sameDayAppointments.some((other) =>
        hasTimeOverlap({ startTime: checkStart, endTime: checkEnd }, other)
      )
    ) {
      return NextResponse.json(
        { error: "Ese horario ya está ocupado por otro turno" },
        { status: 409 }
      );
    }
  }

  const appointment = await prisma.appointment.update({
    where: { id },
    data: {
      ...(nextStartTime ? { startTime: nextStartTime } : {}),
      ...(nextEndTime ? { endTime: nextEndTime } : {}),
      ...(parsed.data.serviceId ? { serviceId: parsed.data.serviceId } : {}),
      ...(nextPriceCents !== undefined ? { priceCents: nextPriceCents } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.paymentStatus !== undefined
        ? { paymentStatus: parsed.data.paymentStatus }
        : {}),
      ...(parsed.data.paymentMethod !== undefined
        ? { paymentMethod: parsed.data.paymentMethod }
        : {}),
      ...(parsed.data.notes !== undefined
        ? { notes: parsed.data.notes?.trim() || null }
        : {}),
    },
    include: {
      service: true,
      client: true,
    },
  });

  return NextResponse.json({ appointment });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.appointment.findFirst({
    where: { id, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Turno no encontrado" }, { status: 404 });
  }

  await prisma.appointment.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
