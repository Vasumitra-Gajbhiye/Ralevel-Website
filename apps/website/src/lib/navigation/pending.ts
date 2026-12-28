/**
 * Says when the site starts to move to another page.
 *
 * The router reports its own moves (instrumentation-client.ts). A plain <a> is a full page load,
 * which the router never hears about, so the progress bar adds those itself.
 * It is a window event because the reporter and the listeners are bundled apart.
 */
export const NAVIGATION_EVENT = "ralevel:navigation";

export type NavigationStart = { href: string; type: "push" | "replace" | "traverse" };

export function announceNavigation(href: string, type: NavigationStart["type"]) {
  window.dispatchEvent(new CustomEvent<NavigationStart>(NAVIGATION_EVENT, { detail: { href, type } }));
}

export function onNavigation(listener: (start: NavigationStart) => void) {
  const handle = (event: Event) => listener((event as CustomEvent<NavigationStart>).detail);
  window.addEventListener(NAVIGATION_EVENT, handle);
  return () => window.removeEventListener(NAVIGATION_EVENT, handle);
}

/** The page an address opens, without its #part. Null when it is on another site or isn't an address. */
export function pageOf(href: string, base: string): string | null {
  try {
    const url = new URL(href, base);
    return url.origin === new URL(base).origin ? url.pathname + url.search : null;
  } catch {
    return null;
  }
}

type Click = Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "defaultPrevented">;
type Anchor = { href: string; target: string; download: boolean };

/** Where a click on a plain link loads, or null when this tab stays where it is. */
export function fullLoadTarget(click: Click, anchor: Anchor, here: string): string | null {
  // The router has already taken a click it handles, so what is left is a full page load.
  if (click.defaultPrevented || click.button !== 0) return null;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null;
  if (anchor.download || (anchor.target && anchor.target !== "_self")) return null;
  const page = pageOf(anchor.href, here);
  // A file from an API route downloads without leaving the page.
  if (!page || page.startsWith("/api/") || page === pageOf(here, here)) return null;
  return page;
}
