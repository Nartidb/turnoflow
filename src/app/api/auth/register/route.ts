import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { registerSchema } from "@/lib/validators";
import { slugify } from "@/lib/scheduling";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const { name, email, password, businessName, profession } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Ya existe una cuenta con ese email" },
        { status: 409 }
      );
    }

    const baseSlug = slugify(businessName) || "mi-negocio";
    let slug = baseSlug;
    let counter = 1;
    while (await prisma.user.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter++}`;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        businessName: businessName.trim(),
        slug,
        profession: profession?.trim() || "Servicios Profesionales",
      },
      select: {
        id: true,
        name: true,
        email: true,
        businessName: true,
        slug: true,
      },
    });

    await setSessionCookie({ userId: user.id, email: user.email });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("Error en POST /api/auth/register:", error);
    return NextResponse.json(
      { error: "No se pudo completar el registro" },
      { status: 500 }
    );
  }
}
