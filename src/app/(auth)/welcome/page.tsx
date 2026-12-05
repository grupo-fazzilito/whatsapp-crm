import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getAccessBlock, getWorkspaceContext } from "@/lib/workspace/context";
import { WelcomeForm } from "./welcome-form";
import { safeNext } from "@/lib/billing/checkout-path";

// First stop after signing up with Google / Facebook: the account exists but
// has no business yet. Anyone who already has one goes to the dashboard.
export default async function WelcomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (await getAccessBlock()) redirect("/account-deletion");
  if (await getWorkspaceContext()) redirect(next ?? "/dashboard");
  return <WelcomeForm next={next} />;
}
