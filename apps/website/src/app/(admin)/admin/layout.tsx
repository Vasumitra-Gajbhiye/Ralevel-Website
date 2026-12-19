import { canEnterAdmin, canOpenAdminPath, sectionsForRoles } from "@/lib/admin-access/resolve";
import { getAdminSection, matchAdminSection } from "@/lib/admin-access/sections";
import { getAdminAccessMap } from "@/lib/admin-access/server";
import { getAuthSession } from "@/lib/getAuthSession";
import { countRequestsNeedingReview } from "@/lib/data/admin/resource-change-requests";
import { countDecksInReview } from "@/lib/flashcards/service";
import NoAccess from "@/components/NoAccess";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import React from "react";
import AdminLayoutShell from "./AdminLayoutShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAuthSession();
  const roles = session?.userData?.roles ?? [];
  const accessMap = await getAdminAccessMap();

  if (!session || !canEnterAdmin(accessMap, roles)) {
    redirect("/");
  }

  const headersList = await headers();
  const pathname = headersList.get("x-pathname") ?? "";
  // Without a pathname, leave the decision to the page's own guardSection.
  const allowed = !pathname || canOpenAdminPath(accessMap, roles, pathname);
  const section = matchAdminSection(pathname);

  const sections = sectionsForRoles(accessMap, roles);
  const nav = sections.flatMap((key) => getAdminSection(key).nav);

  const setBadge = (href: string, badge: number) => {
    const index = nav.findIndex((link) => link.href === href);
    if (badge > 0 && index >= 0) nav[index] = { ...nav[index], badge };
  };

  // Reviewers see how many resource changes and flashcard decks are waiting.
  const [requests, decks] = await Promise.all([
    sections.includes("resource-publish") ? countRequestsNeedingReview().catch(() => 0) : 0,
    sections.includes("flashcard-publish") ? countDecksInReview().catch(() => 0) : 0,
  ]);
  setBadge("/admin/resource-cms/requests", requests);
  setBadge("/admin/flashcards", decks);

  return (
    <AdminLayoutShell nav={nav}>
      {allowed ? (
        children
      ) : (
        <NoAccess
          message={
            section
              ? `You don't have access to ${section.label}.`
              : "You don't have permission to access this page."
          }
        />
      )}
    </AdminLayoutShell>
  );
}
