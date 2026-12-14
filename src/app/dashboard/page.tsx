import {
  getSessionFromRequest,
  PUBLIC_USER_EMAIL,
  PUBLIC_USER_NAME,
} from "@/lib/auth";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSessionFromRequest();

  return (
    <DashboardClient
      initialUser={{
        name: session?.name ?? PUBLIC_USER_NAME,
        email: session?.email ?? PUBLIC_USER_EMAIL,
        role: session?.role ?? "user",
      }}
      isPublicMode={!session}
    />
  );
}
