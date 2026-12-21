import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clientSchema } from "@/lib/validators";
import { normalizePhone } from "@/lib/scheduling";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();

  const clients = await prisma.client.findMany({
    where: {
      userId: session.userId,
      archived: false,
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { phone: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { appointments: true } },
    },
  });

  return NextResponse.json({ clients });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = clientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos" },
      { status: 400 }
    );
  }

  const phone = parsed.data.phone?.trim() || null;
  const phoneNormalized = phone ? normalizePhone(phone) || null : null;

  const client = await prisma.client.create({
    data: {
      userId: session.userId,
      name: parsed.data.name.trim(),
      email: parsed.data.email?.trim() || null,
      phone,
      phoneNormalized,
      notes: parsed.data.notes?.trim() || null,
    },
  });

  return NextResponse.json({ client }, { status: 201 });
}
