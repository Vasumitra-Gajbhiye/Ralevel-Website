type NavItem = {
  title: string;
  href: string;
  /** Shown only to signed-in visitors. */
  signedIn?: boolean;
};

export const navListItems: readonly NavItem[] = [
  { title: "Home", href: "/" },
  { title: "Certificates", href: "/certificates" },
  { title: "Resources", href: "/resources" },
  { title: "Flashcards", href: "/flashcards" },
  { title: "My study", href: "/study", signedIn: true },
  { title: "Scholarships", href: "/scholarships" },
  { title: "Blogs", href: "/blogs" },
  { title: "Apply", href: "/apply" },
];

/** The header links this visitor sees. */
export const navItemsFor = (isSignedIn: boolean) =>
  navListItems.filter((item) => !item.signedIn || isSignedIn);

/** Active on the item's own page and anything beneath it (except Home). */
export function isNavItemActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
