import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { adminState } from "@/app/_lib/admin";
import { getStatus } from "@/app/_lib/adminStatus";

import AccountPage from "@/app/_components/accountPage";
import Manage from "@/app/_components/manage";
import NeedsSecondFactor from "@/app/_components/needsSecondFactor";

export const dynamic = "force-dynamic";

export default async function ManagePage() {
  const { status } = await adminState();

  if (status === "anonymous") redirect("/login");
  if (status === "not_admin") notFound();

  const session = await auth();

  if (status === "no_mfa") {
    return (
      <AccountPage session={session} title="Manage">
        <NeedsSecondFactor />
      </AccountPage>
    );
  }

  return (
    <AccountPage maxW="5xl" session={session} title="Manage">
      <Manage status={await getStatus()} />
    </AccountPage>
  );
}
