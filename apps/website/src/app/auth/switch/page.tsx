"use client";

import { Busy } from "@/components/ui/spinner";
import { useClerk } from "@clerk/nextjs";
import { useEffect } from "react";

export default function SwitchAccountPage() {
  const { signOut } = useClerk();

  useEffect(() => {
    signOut({ redirectUrl: "/sign-in" });
  }, [signOut]);

  return (
    <div role="status" className="min-h-screen flex items-center justify-center text-gray-500">
      <Busy>Redirecting to sign in…</Busy>
    </div>
  );
}
