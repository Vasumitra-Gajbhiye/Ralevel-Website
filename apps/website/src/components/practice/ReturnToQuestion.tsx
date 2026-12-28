"use client";

import { useStudy } from "@/components/study/StudyAccount";
import { peekReturn, type ReturnOffer, returnOffer } from "@/lib/course/practice/return-to";
import { loadSessions } from "@/lib/course/practice/session";
import { PiArrowLeftBold } from "react-icons/pi";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * In the notes, the way back to the question that sent the student here. It
 * sits at the top of the explanation they were sent to, so it is in view when
 * they arrive and when they finish reading it. Shown only in the tab that
 * followed the link, for a set that is still on this device.
 */
export default function ReturnToQuestion() {
  const { owner, ready } = useStudy();
  const path = usePathname();
  const [offer, setOffer] = useState<ReturnOffer | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!ready) return;
    const found = returnOffer(peekReturn(owner, Date.now()), loadSessions(owner), path);
    setOffer(found);
    const beside = found?.beside ? document.getElementById(found.beside) : null;
    if (!beside) return setHost(null);
    // Inside the top of the explanation, so the place the link scrolled to still starts with it.
    const node = document.createElement("div");
    beside.prepend(node);
    setHost(node);
    return () => {
      node.remove();
      setHost(null);
    };
  }, [owner, ready, path]);

  if (!offer) return null;
  const link = (
    <p className="mb-4 max-w-[42rem]">
      <Link
        href={offer.href}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 text-sm font-semibold text-sky-800 hover:border-sky-300 hover:bg-sky-100"
      >
        <PiArrowLeftBold aria-hidden size={16} className="shrink-0" />
        {offer.label}
      </Link>
    </p>
  );
  // If the explanation has gone, the way back is still offered, at the top of the lesson.
  return host ? createPortal(link, host) : <div className="mt-4">{link}</div>;
}
