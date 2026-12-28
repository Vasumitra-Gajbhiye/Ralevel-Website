"use client";
import dynamic from "next/dynamic";

const JoinBanner = dynamic(() => import("./join-banner"), {
  ssr: false,
  // Keeps the space, so the page doesn't jump when the banner arrives.
  loading: () => <div aria-hidden className="h-[33rem] bg-[#1565C0] md:h-96" />,
});

export default JoinBanner;