import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { accountsClosed, isSignInPath } from "@/lib/physics9702/rehearsal/session";

const isAdminPage = createRouteMatcher(["/admin(.*)"]);
const isAdminApi = createRouteMatcher(["/api/admin(.*)"]);
const isTasks = createRouteMatcher(["/tasks(.*)", "/api/tasks(.*)"]);

/** Guest-only rehearsal: the answer wherever a sign-in would otherwise be asked for. */
const closed = () =>
  new NextResponse("Signing in is closed for this session. Go back to carry on: your work stays in this browser.", {
    status: 403,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

export default clerkMiddleware(async (auth, req) => {
  // A guest-only rehearsal on this computer, and nowhere else: see accountsClosed.
  const guestOnly = accountsClosed();
  if (guestOnly && isSignInPath(req.nextUrl.pathname)) return closed();

  if (isAdminPage(req) || isAdminApi(req) || isTasks(req)) {
    // Asking for a sign-in here would send a guest to the sign-in service's own page, which this site can't close.
    if (guestOnly && !(await auth()).userId) return closed();
    await auth.protect();
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", req.nextUrl.pathname);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};
