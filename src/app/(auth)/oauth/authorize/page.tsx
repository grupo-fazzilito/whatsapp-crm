import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { listMemberships } from "@/lib/workspace/context";
import { hasRole } from "@/lib/workspace/constants";
import { AUTHORIZE_PARAMS, checkAuthorizeRequest } from "@/lib/mcp/authorize";
import { MCP_MIN_ROLE } from "@/lib/mcp/oauth";
import { getT } from "@/i18n/server";
import { ConsentForm } from "./consent-form";

export const metadata: Metadata = { title: "Conectar app · Whasalia" };

/**
 * OAuth authorization page for MCP clients (Claude, ChatGPT, Cursor...):
 * sign in, pick the business, approve.
 */
export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null);
  const t = await getT();

  const check = await checkAuthorizeRequest(get);
  if (!check.ok && check.kind === "redirect") redirect(check.to);
  if (!check.ok) return <ConsentForm mode="error" message={check.message} />;

  const params: Record<string, string> = {};
  for (const k of AUTHORIZE_PARAMS) {
    const v = get(k);
    if (v) params[k] = v;
  }

  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${new URLSearchParams(params).toString()}`)}`);

  const businesses = (await listMemberships(user.id))
    .filter((m) => hasRole(m.role, MCP_MIN_ROLE))
    .map((m) => ({ id: m.workspace.id, name: (m.workspace as unknown as { name?: string }).name ?? m.workspace.id }));
  if (businesses.length === 0) return <ConsentForm mode="error" message={t("mcp.consent.noAdmin")} />;

  let host = check.req.redirectUri;
  try {
    const u = new URL(check.req.redirectUri);
    host = u.host || u.protocol;
  } catch {}

  return <ConsentForm mode="consent" appName={check.req.client.name} email={user.email} businesses={businesses} params={params} redirectHost={host} />;
}
