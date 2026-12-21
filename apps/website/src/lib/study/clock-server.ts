import "server-only";

import { practiceEntries } from "@/lib/course/practice/bank";
import { cookies } from "next/headers";
import { CLOCK_COOKIE, parseDays, shifted } from "./clock";

/** Now, on the server. Only the local pilot reads the test clock's cookie. */
export async function studyNow(): Promise<Date> {
  if (!practiceEntries().length) return new Date();
  return new Date(shifted(parseDays((await cookies()).get(CLOCK_COOKIE)?.value)));
}
