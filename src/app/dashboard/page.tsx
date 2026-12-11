import { redirect } from "next/navigation";
import { getSessionFromRequest } from "@/lib/auth";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSessionFromRequest();
  if (!session) {
    redirect("/login");
  }

  return (
    <DashboardClient
      initialUser={{
        name: session.name,
        email: session.email,
        role: session.role,
      }}
    />
  );
}
