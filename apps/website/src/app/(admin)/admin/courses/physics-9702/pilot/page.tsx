import { courseSettings } from "@/lib/course/settings";
import Frame from "@/components/course/staff/Frame";
import { DecisionPanel, Problems } from "@/components/course/staff/PilotStudy";
import Students from "@/components/course/staff/PilotStudents";
import { guardSection } from "@/lib/admin-access/page-guard";
import { openStaffPage } from "@/lib/course/content/staff-page";
import { listItems } from "@/lib/course/content/store";
import { isReady, pilotGates } from "@/lib/course/pilot-study";
import { courseReadiness, readStudy } from "@/lib/course/pilot-study-server";
import { Check, Minus } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: `Student test | ${courseSettings.name}` };

export default async function PilotPage() {
  const denied = await guardSection("courses");
  if (denied) return denied;
  const page = await openStaffPage();
  if (page.off) return page.off;
  const { entry, course, actor } = page;
  const items = await listItems(course);
  const [study, readiness] = await Promise.all([readStudy(course), courseReadiness(entry, items)]);
  const gates = pilotGates({ ...readiness, study });
  const ready = isReady(gates);

  return (
    <Frame tab="pilot" years={entry.edition.years} waiting={items.filter((i) => i.review?.status === "waiting").length} reports={readiness.openReports}>
      <section aria-labelledby="verdict">
        <h2 id="verdict" className="text-lg font-semibold text-slate-900">
          {ready ? "Ready to grow" : "Not ready yet"}
        </h2>
        <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {gates.map((gate) => {
            const Icon = gate.met ? Check : Minus;
            return (
              <li key={gate.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                <Icon aria-hidden size={18} className={`mt-0.5 shrink-0 ${gate.met ? "text-emerald-700" : "text-slate-400"}`} />
                <p className="min-w-0 text-sm text-slate-600">
                  <span className="block font-medium text-slate-900">
                    {gate.label}
                    <span className="sr-only">: {gate.met ? "met" : "not met yet"}</span>
                  </span>
                  {gate.detail}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
      <Students course={course} study={study} />
      <Problems course={course} study={study} />
      <DecisionPanel course={course} study={study} canReview={actor.canReview} ready={ready} />
    </Frame>
  );
}
