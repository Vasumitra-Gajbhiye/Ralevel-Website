import { canEnterAdmin, canOpenAdminPath, sectionsForRoles } from "@/lib/admin-access/resolve";
import { getAdminSection, matchAdminSection } from "@/lib/admin-access/sections";
import { getAdminAccessMap } from "@/lib/admin-access/server";
import { getAuthSession } from "@/lib/getAuthSession";
import { countRequestsNeedingReview } from "@/lib/data/admin/resource-change-requests";
import { countDecksInReview } from "@/lib/flashcards/service";
import { STAFF_BASE } from "@/lib/course/content/staff-urls";
import { listItems } from "@/lib/course/content/store";
import { physicsPilotEnabled } from "@/lib/physics9702/pilot";
import NoAccess from "@/components/NoAccess";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import React from "react";
import AdminLayoutShell from "./AdminLayoutShell";

const PHYSICS_9702 = { board: "cambridge", level: "as-level", subject: "physics", code: "9702", examYear: 2027 };
const countWaiting = async () =>
  (await listItems("cambridge/physics/9702/2025-2027")).filter((item) => item.review?.status === "waiting").length;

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

  // The Physics pilot runs on local copies only, so its link does too.
  const course = sections.includes("courses") && physicsPilotEnabled(PHYSICS_9702);
  if (course) {
    const after = nav.findIndex((link) => link.href === "/admin/flashcards");
    nav.splice(after < 0 ? nav.length : after + 1, 0, { href: STAFF_BASE, label: "Courses" });
  }

  // Reviewers see how many resource changes, flashcard decks and lesson parts are waiting.
  const [requests, decks, lessons] = await Promise.all([
    sections.includes("resource-publish") ? countRequestsNeedingReview().catch(() => 0) : 0,
    sections.includes("flashcard-publish") ? countDecksInReview().catch(() => 0) : 0,
    course && sections.includes("course-review") ? countWaiting().catch(() => 0) : 0,
  ]);
  setBadge(STAFF_BASE, lessons);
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
