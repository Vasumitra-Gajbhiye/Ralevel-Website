"use client";

import { input } from "@/components/course/staff/ui";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";

/** Every topic in the syllabus, grouped by level. */
export default function TopicPicker({ current, stages }: { current: string; stages: { label: string; topics: { id: string; label: string }[] }[] }) {
  const path = usePathname();
  const router = useRouter();
  return (
    <label className="mb-5 block max-w-md text-sm font-medium text-slate-900">
      Topic
      <select className={`${input} mt-1.5 min-h-11 font-normal`} value={current} onChange={(e) => router.push(`${path}?topic=${e.target.value}`)}>
        {stages.map(({ label, topics }) => (
          <optgroup key={label} label={label}>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
