import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DashboardClient from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [services, clients, appointments] = await Promise.all([
    prisma.service.findMany({
      where: { userId: user.id, archived: false },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { appointments: true } } },
    }),
    prisma.client.findMany({
      where: { userId: user.id, archived: false },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { appointments: true } } },
    }),
    prisma.appointment.findMany({
      where: { userId: user.id },
      orderBy: { startTime: "desc" },
      include: { service: true, client: true },
    }),
  ]);

  return (
    <DashboardClient
      initialUser={user}
      initialServices={services.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      }))}
      initialClients={clients.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      }))}
      initialAppointments={appointments.map((a) => ({
        ...a,
        startTime: a.startTime.toISOString(),
        endTime: a.endTime.toISOString(),
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
        service: {
          ...a.service,
          createdAt: a.service.createdAt.toISOString(),
          updatedAt: a.service.updatedAt.toISOString(),
        },
        client: {
          ...a.client,
          createdAt: a.client.createdAt.toISOString(),
          updatedAt: a.client.updatedAt.toISOString(),
        },
      }))}
    />
  );
}
