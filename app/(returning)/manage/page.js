import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { adminState } from "@/app/_lib/admin";
import { getStatus } from "@/app/_lib/adminStatus";
import { listAudit, listUsers } from "@/app/_lib/adminUsers";
import { listBots } from "@/app/_lib/adminBots";
import { listTemplates } from "@/app/_lib/adminTemplates";

import AccountPage from "@/app/_components/accountPage";
import Manage from "@/app/_components/manage";
import { MANAGE_TABS } from "@/app/_lib/manageTabs";
import NeedsSecondFactor from "@/app/_components/needsSecondFactor";

export const dynamic = "force-dynamic";

const loaders = {
  status: async () => ({ status: await getStatus() }),
  users: async (params) => ({ users: await listUsers(params) }),
  bots: async (params) => ({ bots: await listBots(params) }),
  templates: async (params) => ({ templates: await listTemplates(params) }),
  audit: async (params) => ({ audit: await listAudit(params) }),
};

export default async function ManagePage({ searchParams }) {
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

  const params = (await searchParams) ?? {};
  const tab = MANAGE_TABS.includes(params.tab) ? params.tab : "status";

  return (
    <AccountPage maxW="6xl" session={session} title="Manage">
      <Manage params={params} tab={tab} {...await loaders[tab](params)} />
    </AccountPage>
  );
}
