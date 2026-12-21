import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { settingsSchema } from "@/lib/validators";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos" },
      { status: 400 }
    );
  }

  if (parsed.data.workEndHour <= parsed.data.workStartHour) {
    return NextResponse.json(
      { error: "La hora de cierre debe ser mayor a la hora de apertura" },
      { status: 400 }
    );
  }

  if (parsed.data.slug && parsed.data.slug !== user.slug) {
    const slugTaken = await prisma.user.findUnique({
      where: { slug: parsed.data.slug },
      select: { id: true },
    });
    if (slugTaken && slugTaken.id !== user.id) {
      return NextResponse.json(
        { error: "Ese enlace público ya está en uso por otro negocio" },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      businessName: parsed.data.businessName,
      profession: parsed.data.profession,
      currency: parsed.data.currency,
      workStartHour: parsed.data.workStartHour,
      workEndHour: parsed.data.workEndHour,
      workDays: parsed.data.workDays,
      ...(parsed.data.slug ? { slug: parsed.data.slug } : {}),
      ...(parsed.data.timezone ? { timezone: parsed.data.timezone } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      businessName: true,
      slug: true,
      profession: true,
      currency: true,
      timezone: true,
      workStartHour: true,
      workEndHour: true,
      workDays: true,
    },
  });

  return NextResponse.json({ user: updated });
}
