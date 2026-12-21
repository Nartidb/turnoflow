import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { normalizePhone } from "./scheduling";

export const DEMO_EMAIL = "demo@turnoflow.app";
export const DEMO_SLUG = "estudio-aura";

function addDays(base: Date, days: number, hour: number, minute = 0): Date {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  // Hora Argentina (UTC-3) -> sumar 3 horas para guardar en UTC exacto
  d.setUTCHours(hour + 3, minute, 0, 0);
  return d;
}

/**
 * Crea el negocio demo "Estudio Aura" solo si todavía no existe en la base de datos.
 * Ideal para que la demo en vivo en Vercel funcione desde el primer acceso sin seed manual.
 */
export async function ensureDemoBusiness(): Promise<void> {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: DEMO_EMAIL }, { slug: DEMO_SLUG }] },
    select: { id: true },
  });

  if (existing) return;

  const passwordHash = await bcrypt.hash("demo1234", 10);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: "Sofía Martínez",
        email: DEMO_EMAIL,
        passwordHash,
        businessName: "Estudio Aura",
        slug: DEMO_SLUG,
        profession: "Kinesiología & Bienestar",
        currency: "ARS",
        timezone: "America/Argentina/Buenos_Aires",
        workStartHour: 9,
        workEndHour: 19,
        workDays: "1,2,3,4,5,6",
      },
    });
  } catch {
    // Si dos requests simultáneas intentan crearlo a la vez, ignorar conflicto único
    return;
  }

  const services = await Promise.all([
    prisma.service.create({
      data: {
        userId: user.id,
        name: "Sesión de Kinesiología",
        description: "Evaluación postural y rehabilitación personalizada.",
        durationMin: 45,
        priceCents: 2200000,
        color: "#2563eb",
      },
    }),
    prisma.service.create({
      data: {
        userId: user.id,
        name: "Masaje Descontracturante",
        description: "Sesión enfocada en espalda, cuello y hombros.",
        durationMin: 60,
        priceCents: 2800000,
        color: "#7c3aed",
      },
    }),
    prisma.service.create({
      data: {
        userId: user.id,
        name: "Consulta Inicial / Evaluación",
        description: "Primera entrevista y armado de plan de tratamiento.",
        durationMin: 30,
        priceCents: 1500000,
        color: "#059669",
      },
    }),
    prisma.service.create({
      data: {
        userId: user.id,
        name: "Pack Seguimiento Deportivo",
        description: "Recuperación muscular post-entrenamiento.",
        durationMin: 60,
        priceCents: 3200000,
        color: "#ea580c",
      },
    }),
  ]);

  const demoClients = [
    {
      name: "Lucas Fernández",
      email: "lucas.fernandez@ejemplo.com",
      phone: "+54 9 11 5542-1980",
      notes: "Corredor amateur, prefiere turnos por la tarde.",
    },
    {
      name: "Valentina Gómez",
      email: "valen.gomez@ejemplo.com",
      phone: "+54 9 11 4410-8832",
      notes: "Contractura cervical recurrente.",
    },
    {
      name: "Mateo Silva",
      email: "mateo.silva@ejemplo.com",
      phone: "+54 9 11 6209-3314",
      notes: "Viene cada 15 días. Paga por transferencia.",
    },
    {
      name: "Camila Rojas",
      email: "camila.rojas@ejemplo.com",
      phone: "+54 9 11 3992-7105",
      notes: "Primera consulta agendada online.",
    },
    {
      name: "Julián Paredes",
      email: "julian.p@ejemplo.com",
      phone: "+54 9 11 5120-4401",
      notes: null,
    },
  ];

  const clients = await Promise.all(
    demoClients.map((c) =>
      prisma.client.create({
        data: {
          userId: user.id,
          name: c.name,
          email: c.email,
          phone: c.phone,
          phoneNormalized: normalizePhone(c.phone),
          notes: c.notes,
        },
      })
    )
  );

  const now = new Date();
  const appts = [
    {
      service: services[0],
      client: clients[0],
      start: addDays(now, -5, 10, 0),
      status: "COMPLETED",
      paymentStatus: "PAID",
      paymentMethod: "TRANSFER",
    },
    {
      service: services[1],
      client: clients[1],
      start: addDays(now, -4, 15, 0),
      status: "COMPLETED",
      paymentStatus: "PAID",
      paymentMethod: "MERCADOPAGO",
    },
    {
      service: services[3],
      client: clients[2],
      start: addDays(now, -2, 11, 0),
      status: "COMPLETED",
      paymentStatus: "PAID",
      paymentMethod: "CARD",
    },
    {
      service: services[2],
      client: clients[4],
      start: addDays(now, -1, 17, 0),
      status: "COMPLETED",
      paymentStatus: "UNPAID",
      paymentMethod: null,
      notes: "Quedó en enviar comprobante de transferencia.",
    },
    {
      service: services[0],
      client: clients[1],
      start: addDays(now, 0, 10, 0),
      status: "CONFIRMED",
      paymentStatus: "PAID",
      paymentMethod: "MERCADOPAGO",
    },
    {
      service: services[1],
      client: clients[0],
      start: addDays(now, 0, 14, 0),
      status: "CONFIRMED",
      paymentStatus: "UNPAID",
      paymentMethod: null,
    },
    {
      service: services[2],
      client: clients[3],
      start: addDays(now, 0, 16, 30),
      status: "PENDING",
      paymentStatus: "UNPAID",
      paymentMethod: null,
      notes: "Reserva realizada desde el enlace público.",
    },
    {
      service: services[3],
      client: clients[2],
      start: addDays(now, 1, 11, 0),
      status: "CONFIRMED",
      paymentStatus: "UNPAID",
      paymentMethod: null,
    },
    {
      service: services[0],
      client: clients[4],
      start: addDays(now, 2, 15, 0),
      status: "CONFIRMED",
      paymentStatus: "UNPAID",
      paymentMethod: null,
    },
  ];

  for (const item of appts) {
    const endTime = new Date(
      item.start.getTime() + item.service.durationMin * 60_000
    );
    await prisma.appointment.create({
      data: {
        userId: user.id,
        serviceId: item.service.id,
        clientId: item.client.id,
        startTime: item.start,
        endTime,
        status: item.status,
        paymentStatus: item.paymentStatus,
        paymentMethod: item.paymentMethod,
        priceCents: item.service.priceCents,
        notes: item.notes,
      },
    });
  }
}
