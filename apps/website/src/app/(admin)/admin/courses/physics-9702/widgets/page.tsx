import { InteractiveWidget } from "@/components/course/widgets/renderers";
import { guardSection } from "@/lib/admin-access/page-guard";
import { STAFF_BASE } from "@/lib/course/content/staff-urls";
import {
  ENABLED_WIDGET_KINDS,
  WIDGET_LABELS,
} from "@/lib/course/lessons/blocks/interactive";
import { samplesForWidget } from "@/lib/course/lessons/blocks/interactive/samples";
import { courseSettings } from "@/lib/course/settings";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: `Widget gallery | ${courseSettings.name}` };

export default async function WidgetGalleryPage() {
  const denied = await guardSection("courses");
  if (denied) return denied;

  return (
    <div className="mx-auto max-w-4xl tracking-normal">
      <header className="space-y-2 border-b border-slate-200 pb-5">
        <Link
          href={STAFF_BASE}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-sky-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
        >
          <ArrowLeft aria-hidden size={16} />
          Back to {courseSettings.name}
        </Link>
        <h1 className="text-2xl font-semibold text-slate-900">Interactive widget gallery</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
          Reference examples for all four kit widgets. These same JSON blocks live in{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
            lib/course/lessons/blocks/interactive/samples.ts
          </code>{" "}
          and are checked automatically in tests and served as examples by the notes MCP.
        </p>
        <nav aria-label="Widget kinds" className="flex flex-wrap gap-2 pt-2">
          {ENABLED_WIDGET_KINDS.map((kind) => (
            <a
              key={kind}
              href={`#${kind}`}
              className="inline-flex min-h-10 items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              {WIDGET_LABELS[kind]}
            </a>
          ))}
        </nav>
      </header>

      <div className="mt-8 space-y-14">
        {ENABLED_WIDGET_KINDS.map((kind) => {
          const samples = samplesForWidget(kind);
          return (
            <section key={kind} id={kind} className="scroll-mt-24 space-y-8">
              <div className="border-b border-slate-100 pb-2">
                <h2 className="text-xl font-semibold text-slate-900">{WIDGET_LABELS[kind]}</h2>
                <p className="mt-0.5 font-mono text-xs text-slate-500">{kind}</p>
              </div>
              {samples.map((sample) => (
                <div key={sample.slug} className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{sample.label}</h3>
                    <span className="text-xs text-slate-500">{sample.topic}</span>
                  </div>
                  <InteractiveWidget block={sample.block} />
                  <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm">
                    <summary className="cursor-pointer font-medium text-slate-700">
                      Show JSON block ({sample.slug})
                    </summary>
                    <pre className="mt-2 overflow-x-auto pb-2 font-mono text-xs leading-relaxed text-slate-800">
                      {JSON.stringify(sample.block, null, 2)}
                    </pre>
                  </details>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
