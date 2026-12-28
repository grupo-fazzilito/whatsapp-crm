import { socialProviders } from "@/lib/auth/server";
import { SignupForm } from "./signup-form";
import { safeNext } from "@/lib/billing/checkout-path";
import { isOpenMarket } from "@/lib/workspace/countries";

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return <SignupForm providers={socialProviders()} socialError={!!params.social_error} next={safeNext(typeof params.next === "string" ? params.next : null)} initialCountry={params.pais === "venezuela" && isOpenMarket("VE") ? "VE" : undefined} />;
}
