import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { homePath } from "@/app/_lib/homePath";
import { isMaintenanceOn } from "@/app/_lib/maintenance";

export default async function Home() {
  const session = await auth();

  // the layout shows the maintenance page instead
  if (!session && (await isMaintenanceOn())) {
    return null;
  }

  redirect(homePath(session));
}
