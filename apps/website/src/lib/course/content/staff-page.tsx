import "server-only";

import { guardSection } from "@/lib/admin-access/page-guard";
import { getAuthSession } from "@/lib/getAuthSession";
import type { ReactElement } from "react";
import type { CourseKey } from "../ids";
import type { CourseEntry } from "../registry";
import { staffActor, staffCourse } from "./staff";
import type { Actor } from "./workflow";

const KEY: CourseKey = "cambridge/physics/9702/2025-2027";

/** Call first in every staff course page, and return `denied` when there is one. */
export async function openStaffPage(): Promise<{ denied: ReactElement } | { denied: null; entry: CourseEntry; actor: Actor; course: CourseKey }> {
  const denied = await guardSection("courses");
  if (denied) return { denied };
  const entry = staffCourse(KEY);
  if (!entry) {
    return {
      denied: (
        <div className="mx-auto max-w-4xl space-y-2 tracking-normal">
          <h1 className="text-xl font-semibold text-slate-900">Physics 9702 is off here</h1>
          <p className="text-sm text-slate-600">It runs on a local copy of the site only, started with PHYSICS_9702_PILOT=local.</p>
        </div>
      ),
    };
  }
  return { denied: null, entry, actor: await staffActor((await getAuthSession())!), course: KEY };
}
