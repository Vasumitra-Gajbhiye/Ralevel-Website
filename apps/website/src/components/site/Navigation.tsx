"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdminEntry } from "@/hooks/useAdminEntry";
import { isStaff, sanitizeRoles } from "@/lib/roles";
import { applySuperAdminRoles } from "@/lib/superAdmin";
import { useUser } from "@clerk/nextjs";
import { PiCaretDownBold, PiListBold, PiUser } from "react-icons/pi";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavItemActive, mobileMenuItems, moreItemsFor, navListItems } from "./navigation-data";
import { pageAccountsClosed } from "@/lib/physics9702/rehearsal/session";

function MenuLinks({
  items,
  mobile = false,
}: {
  items: typeof navListItems;
  mobile?: boolean;
}) {
  const path = usePathname();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={mobile ? "Open menu" : "More"}
        className={
          mobile
            ? "grid size-11 place-items-center rounded-xl hover:bg-sky-50 lg:hidden"
            : "flex h-11 items-center gap-1 hover:text-sky-700"
        }
      >
        {mobile ? (
          <PiListBold aria-hidden size={22} />
        ) : (
          <>
            More <PiCaretDownBold aria-hidden size={15} />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-56 rounded-2xl p-2 tracking-normal"
      >
        {items.map(({ href, title }) => (
          <DropdownMenuItem
            key={href}
            asChild
            className="min-h-11 cursor-pointer rounded-lg px-3 focus:bg-sky-50 focus:text-sky-800"
          >
            <Link
              href={href}
              aria-current={isNavItemActive(path, href) ? "page" : undefined}
              className="aria-[current=page]:text-sky-700"
            >
              {title}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function Navigation({ practice = false }: { practice?: boolean }) {
  const pathname = usePathname();
  const { isSignedIn, user } = useUser();
  const roles = applySuperAdminRoles(
    user?.primaryEmailAddress?.emailAddress ?? "",
    sanitizeRoles(user?.publicMetadata?.roles),
  );
  const showAdmin = useAdminEntry(isSignedIn ? user?.id : undefined, roles);
  const extra = moreItemsFor(practice);
  if (isSignedIn) extra.push({ href: "/profile", title: "Profile settings" });
  if (isSignedIn && isStaff(roles))
    extra.push({ href: "/tasks", title: "Tasks" });
  if (showAdmin) extra.push({ href: "/admin", title: "Admin" });

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-200/80 bg-white/95 tracking-normal text-slate-900 backdrop-blur">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10 focus:rounded-md focus:bg-sky-800 focus:p-3 focus:text-white"
      >
        Skip to content
      </a>
      <nav
        aria-label="Main"
        className="study-wrap flex h-[72px] items-center justify-between gap-2 text-sm font-medium"
      >
        <Link
          href="/"
          className="flex items-center gap-2 text-xl font-bold tracking-tight"
        >
          <Image src="/alevel.svg" alt="" width={40} height={30} priority />
          r/alevel
        </Link>
        <div className="hidden h-full items-center gap-6 text-slate-600 lg:flex xl:gap-8">
          {navListItems.map(({ title, href }) => (
            <Link
              key={href}
              href={href}
              aria-current={
                isNavItemActive(pathname, href) ? "page" : undefined
              }
              className="flex h-full items-center border-b-[3px] border-transparent pt-[3px] transition-colors hover:text-sky-700 aria-[current=page]:border-cyan-500 aria-[current=page]:text-sky-700"
            >
              {title}
            </Link>
          ))}
          <MenuLinks items={extra} />
        </div>
        <div className="flex items-center gap-1 sm:gap-5">
          {isSignedIn ? (
            <Link
              href="/dashboard"
              aria-label="My study dashboard"
              className="grid size-10 place-items-center rounded-full bg-cyan-50 text-sky-700 ring-1 ring-sky-100"
            >
              {user.imageUrl ? (
                <Image
                  className="rounded-full"
                  src={user.imageUrl}
                  alt=""
                  width={40}
                  height={40}
                />
              ) : (
                <PiUser aria-hidden size={22} />
              )}
            </Link>
          ) : pageAccountsClosed() ? null : (
            // The line above is only ever true in a guest-only rehearsal on this computer, which has no sign-in to offer.
            <>
              <Link
                className="grid h-11 place-items-center px-2 hover:text-sky-700"
                href="/sign-in"
              >
                Sign in
              </Link>
              <Link
                className="hidden rounded-xl bg-sky-700 px-5 py-3 text-white transition hover:bg-sky-800 active:scale-95 sm:block"
                href="/sign-up"
              >
                Sign up
              </Link>
            </>
          )}
          <MenuLinks
            mobile
            items={mobileMenuItems(extra, { signedIn: !!isSignedIn, accountsClosed: pageAccountsClosed() })}
          />
        </div>
      </nav>
    </header>
  );
}
