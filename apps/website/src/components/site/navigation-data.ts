export const navListItems = [
  { title: "Home", href: "/" },
  { title: "Revision notes", href: "/notes" },
  { title: "Past papers", href: "/past-papers" },
  { title: "Flashcards", href: "/flashcards" },
  { title: "Dashboard", href: "/dashboard" },
];

export const moreItems = [
  { title: "Resources", href: "/resources" },
  { title: "Practice", href: "/mcq-practice" },
  { title: "Scholarships", href: "/scholarships" },
  { title: "Blogs", href: "/blogs" },
  { title: "Certificates", href: "/certificates" },
  { title: "Apply", href: "/apply" },
  { title: "About us", href: "/about" },
];

export function isNavItemActive(pathname: string, href: string) {
  if (href === "/mcq-practice" && pathname === "/theory-practice") return true;
  // Courses and lessons keep their /learn addresses.
  if (href === "/notes" && pathname.startsWith("/learn/")) return true;
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}
