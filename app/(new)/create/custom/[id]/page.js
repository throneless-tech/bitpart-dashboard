import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

import CustomCreate from "@/app/_components/customCreate";
import NotAuthenticated from "@/app/_components/notAuthenticated";

export default async function CustomCreatePage({ params }) {
  const { id } = await params;
  const session = await auth();

  if (!session) return <NotAuthenticated />;

  const grant = await prisma.botTemplateGrant.findUnique({
    where: { userId_templateId: { userId: session.user.id, templateId: id } },
    select: {
      template: { select: { id: true, name: true, description: true } },
    },
  });

  if (!grant) notFound();

  return <CustomCreate session={session} template={grant.template} />;
}
