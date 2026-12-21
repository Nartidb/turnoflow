import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function addDays(base: Date, days: number, hour: number, minute = 0): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  const demoEmail = "demo@turnoflow.app";
  const passwordHash = await bcrypt.hash("demo1234", 10);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      name: "Sofía Martínez",
      email: demoEmail,
      passwordHash,
      businessName: "Estudio Aura",
      slug: "estudio-aura",
      profession: "Kinesiología & Bienestar",
      currency: "ARS",
      timezone: "America/Argentina/Buenos_Aires",
      workStartHour: 9,
      workEndHour: 19,
      workDays: "1,2,3,4,5,6",
    },
  });

  // Limpiar datos previos del usuario demo para mantener el seed idempotente
  await prisma.appointment.deleteMany({ where: { userId: user.id } });
  await prisma.service.deleteMany({ where: { userId: user.id } });
  await prisma.client.deleteMany({ where: { userId: user.id } });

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

  const clients = await Promise.all([
    prisma.client.create({
      data: {
        userId: user.id,
        name: "Lucas Fernández",
        email: "lucas.fernandez@ejemplo.com",
        phone: "+54 9 11 5542-1980",
        phoneNormalized: "5491155421980",
        notes: "Corredor amateur, prefiere turnos por la tarde.",
      },
    }),
    prisma.client.create({
      data: {
        userId: user.id,
        name: "Valentina Gómez",
        email: "valen.gomez@ejemplo.com",
        phone: "+54 9 11 4410-8832",
        phoneNormalized: "5491144108832",
        notes: "Contractura cervical recurrente.",
      },
    }),
    prisma.client.create({
      data: {
        userId: user.id,
        name: "Mateo Silva",
        email: "mateo.silva@ejemplo.com",
        phone: "+54 9 11 6209-3314",
        phoneNormalized: "5491162093314",
        notes: "Viene cada 15 días. Paga por transferencia.",
      },
    }),
    prisma.client.create({
      data: {
        userId: user.id,
        name: "Camila Rojas",
        email: "camila.rojas@ejemplo.com",
        phone: "+54 9 11 3992-7105",
        phoneNormalized: "5491139927105",
        notes: "Primera consulta agendada online.",
      },
    }),
    prisma.client.create({
      data: {
        userId: user.id,
        name: "Julián Paredes",
        email: "julian.p@ejemplo.com",
        phone: "+54 9 11 5120-4401",
        phoneNormalized: "5491151204401",
      },
    }),
  ]);

  const now = new Date();

  const appointmentsData = [
    // Turnos pasados completados y cobrados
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
    // Turnos de hoy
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
    // Turnos futuros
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

  for (const item of appointmentsData) {
    const endTime = new Date(item.start.getTime() + item.service.durationMin * 60_000);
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

  console.log("✅ Seed completado:");
  console.log(`   Email demo: ${demoEmail} / Pass: demo1234`);
  console.log(`   URL pública de reservas: /book/${user.slug}`);
}

main()
  .catch((err) => {
    console.error("Error en seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
