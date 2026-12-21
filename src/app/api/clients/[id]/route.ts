import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clientSchema } from "@/lib/validators";
import { normalizePhone } from "@/lib/scheduling";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.client.findFirst({
    where: { id, userId: session.userId, archived: false },
  });

  if (!existing) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = clientSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos" },
      { status: 400 }
    );
  }

  const phone =
    parsed.data.phone !== undefined ? parsed.data.phone?.trim() || null : undefined;
  const phoneNormalized =
    phone !== undefined ? (phone ? normalizePhone(phone) || null : null) : undefined;

  const client = await prisma.client.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name.trim() } : {}),
      ...(parsed.data.email !== undefined
        ? { email: parsed.data.email?.trim() || null }
        : {}),
      ...(phone !== undefined ? { phone, phoneNormalized } : {}),
      ...(parsed.data.notes !== undefined
        ? { notes: parsed.data.notes?.trim() || null }
        : {}),
    },
  });

  return NextResponse.json({ client });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.client.findFirst({
    where: { id, userId: session.userId, archived: false },
  });

  if (!existing) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  // Archivar para conservar historial de turnos y caja intactos
  await prisma.client.update({
    where: { id },
    data: { archived: true },
  });

  return NextResponse.json({ ok: true, archived: true });
}
