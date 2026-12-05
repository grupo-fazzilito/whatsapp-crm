import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getAccessBlock } from "@/lib/workspace/context";
import { getT } from "@/i18n/server";
import { AccountDeletionNotice } from "./notice";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("accountDeletion.pageTitle") };
}

// Where an account being deleted lands after signing in (and the members of
// a business closed with it): the date and, for the account, «Cancelar eliminación».
export default async function AccountDeletionPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const block = await getAccessBlock();
  if (!block) redirect("/dashboard");
  return <AccountDeletionNotice block={block} canCancel={!user.impersonatedBy} />;
}
