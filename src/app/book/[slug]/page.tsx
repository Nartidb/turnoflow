import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DEMO_SLUG, ensureDemoBusiness } from "@/lib/ensure-demo";
import PublicBookingClient from "@/components/PublicBookingClient";

export const dynamic = "force-dynamic";

export default async function PublicBookPage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;

  if (slug === DEMO_SLUG) {
    await ensureDemoBusiness();
  }

  const business = await prisma.user.findUnique({
    where: { slug },
    select: {
      name: true,
      businessName: true,
      slug: true,
      profession: true,
      currency: true,
      timezone: true,
      workStartHour: true,
      workEndHour: true,
      workDays: true,
      services: {
        where: { active: true, archived: false },
        orderBy: { priceCents: "asc" },
      },
    },
  });

  if (!business) {
    notFound();
  }

  return (
    <PublicBookingClient
      business={{
        ...business,
        services: business.services.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          durationMin: s.durationMin,
          priceCents: s.priceCents,
          color: s.color,
        })),
      }}
    />
  );
}
