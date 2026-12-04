import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { homePath } from "@/app/_lib/homePath";

export default async function Home() {
  redirect(homePath(await auth()));
}
