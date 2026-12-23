export const navListItems = [
  { title: "Home", href: "/" },
  { title: "Notes", href: "/notes" },
  { title: "Resources", href: "/resources" },
  { title: "Flashcards", href: "/flashcards" },
  { title: "Dashboard", href: "/dashboard" },
];

/** Where Practice leads while no course has its own question sets. */
export const QUIZZES = "/mcq-practice";

export const moreItems = [
  { title: "Revision notes", href: "/revision-notes" },
  { title: "Past papers", href: "/past-papers" },
  { title: "Practice", href: QUIZZES },
  { title: "Scholarships", href: "/scholarships" },
  { title: "Blogs", href: "/blogs" },
  { title: "Certificates", href: "/certificates" },
  { title: "Apply", href: "/apply" },
  { title: "About us", href: "/about" },
];

/** Practice opens the setup page once a course has question sets. */
export const moreItemsFor = (practice: boolean) =>
  moreItems.map((item) => (practice && item.href === QUIZZES ? { ...item, href: "/practice" } : item));

export function isNavItemActive(pathname: string, href: string) {
  const quiz = pathname === QUIZZES || pathname === "/theory-practice";
  if (quiz && (href === QUIZZES || href === "/practice")) return true;
  // Courses and lessons keep their /learn addresses.
  if (href === "/notes" && pathname.startsWith("/learn/")) return true;
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

type NavItem = { title: string; href: string };

/**
 * Everything in the small-screen menu. A guest is offered Sign up, except in a
 * guest-only rehearsal, whose sign-in pages are closed.
 */
export const mobileMenuItems = (extra: NavItem[], { signedIn, accountsClosed }: { signedIn: boolean; accountsClosed: boolean }): NavItem[] => [
  ...navListItems,
  ...extra,
  ...(!signedIn && !accountsClosed ? [{ title: "Sign up", href: "/sign-up" }] : []),
];
