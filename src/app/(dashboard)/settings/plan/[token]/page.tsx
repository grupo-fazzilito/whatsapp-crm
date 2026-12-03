import { SpecialPlanSignup } from '@/components/billing/special-plan-signup';

/** A special plan's hidden link: the client subscribes to it here (never listed anywhere). */
export default async function SpecialPlanPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SpecialPlanSignup token={token} />;
}
