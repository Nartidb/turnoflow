import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serviceSchema } from "@/lib/validators";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const services = await prisma.service.findMany({
    where: { userId: session.userId, archived: false },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { appointments: true } },
    },
  });

  return NextResponse.json({ services });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = serviceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos" },
      { status: 400 }
    );
  }

  const service = await prisma.service.create({
    data: {
      userId: session.userId,
      name: parsed.data.name.trim(),
      description: parsed.data.description?.trim() || null,
      durationMin: parsed.data.durationMin,
      priceCents: Math.round(parsed.data.price * 100),
      color: parsed.data.color || "#2563eb",
      active: parsed.data.active ?? true,
    },
  });

  return NextResponse.json({ service }, { status: 201 });
}
