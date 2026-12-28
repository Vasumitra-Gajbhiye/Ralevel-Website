import { ClerkProvider } from "@clerk/nextjs";
import { GoogleAnalytics } from "@next/third-parties/google";
import {
  PiCheckCircleFill,
  PiCircleNotchBold,
  PiInfoFill,
  PiWarningCircleFill,
  PiWarningFill,
} from "react-icons/pi";
import { Analytics } from "@vercel/analytics/next";
import { Poppins } from "next/font/google";
import { Suspense } from "react";
import { Toaster } from "sonner";

import NavigationProgress from "@/components/loading/NavigationProgress";
import StudyAccount from "@/components/study/StudyAccount";
import { clerkAppearance } from "@/lib/clerkAppearance";
import { practiceEntries } from "@/lib/course/practice/bank";

import "./globals.css";
import { GUEST_ONLY_STYLE, pageAccountsClosed } from "@/lib/physics9702/rehearsal/session";
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  title: "r/alevel ",
  description:
    "Free A Level notes, past papers, and resources by top students from r/alevel. Study smarter with community-made materials and discussion groups.",
  metadataBase: new URL("https://ralevel.com"),
  openGraph: {
    title: "r/alevel - Notes & Past Papers",
    description:
      "Join 100k+ students sharing free A Level notes, past papers, and advice. For Students. By Students.",
    url: "https://ralevel.com",
    siteName: "r/alevel",
    images: ["/opengraph-image-2.png"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "r/alevel - Notes, Past Papers & Resources",
    description: "By Students. For Students.",
    images: ["/opengraph-image-2.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.png" />
        {/* A guest-only rehearsal has no sign-in, and the sign-in service's own developer panel
            ("Configure your application") would sit over the page on a phone and take the taps meant for it.
            Never true outside a rehearsal: the value is empty in every other build. */}
        {pageAccountsClosed() && <style>{GUEST_ONLY_STYLE}</style>}
      </head>
      <body className={poppins.className + " tracking-widest"}>
        {/* It reads the address, which a page built ahead of time doesn't have. */}
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <ClerkProvider appearance={clerkAppearance}>
          {practiceEntries().length ? <StudyAccount>{children}</StudyAccount> : children}
          <Toaster
            richColors
            position="top-right"
            icons={{
              success: <PiCheckCircleFill aria-hidden size={20} />,
              info: <PiInfoFill aria-hidden size={20} />,
              warning: <PiWarningFill aria-hidden size={20} />,
              error: <PiWarningCircleFill aria-hidden size={20} />,
              loading: <PiCircleNotchBold aria-hidden size={20} className="animate-spin" />,
            }}
          />
          {process.env.NODE_ENV === "production" && <Analytics />}
        </ClerkProvider>
      </body>
      {process.env.NODE_ENV === "production" && (
        <GoogleAnalytics gaId="G-8WQ1YNJQR8" />
      )}
    </html>
  );
}
