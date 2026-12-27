import { courseSettings } from "@/lib/course/settings";
import "server-only";

import { getAuthSession } from "@/lib/getAuthSession";
import type { ReactElement } from "react";
import type { CourseKey } from "../ids";
import type { CourseEntry } from "../registry";
import { staffActor, staffCourse } from "./staff";
import type { Actor } from "./workflow";

const KEY: CourseKey = courseSettings.key;

/** The course and who is looking, or a page to show while the pilot is off. Call after `guardSection`. */
export async function openStaffPage(): Promise<{ off: ReactElement } | { off: null; entry: CourseEntry; actor: Actor; course: CourseKey }> {
  const entry = staffCourse(KEY);
  if (!entry) {
    return {
      off: (
        <div className="mx-auto max-w-4xl space-y-2 tracking-normal">
          <h1 className="text-xl font-semibold text-slate-900">{courseSettings.name} is off here</h1>
          <p className="text-sm text-slate-600">It is switched off on this copy of the site. On a development copy, start it with {courseSettings.pilotSwitch}=local.</p>
        </div>
      ),
    };
  }
  return { off: null, entry, actor: await staffActor((await getAuthSession())!), course: KEY };
}
