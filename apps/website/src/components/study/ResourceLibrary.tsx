"use client";

import PersonalArea from "@/components/personal/PersonalArea";
import { usePersonal } from "@/components/personal/usePersonal";
import type { StudentCourses } from "@/lib/student-courses";
import type { StudySubject } from "@/lib/study-catalogue";
import Link from "next/link";
import Library from "./Library";

/** Every subject, with a signed-in student's own ones first. */
export default function ResourceLibrary({ subjects, popular }: { subjects: StudySubject[]; popular: string[] }) {
  const { phase, data } = usePersonal<StudentCourses>("/api/me/subjects", { keep: true });
  return (
    <PersonalArea phase={phase}>
      <p className="mb-7 mt-3 text-slate-600">
        Bookmark a subject to keep it at the top on this device.{" "}
        {data && (
          <Link className="text-sky-700 underline" href="/profile">
            Edit profile subjects
          </Link>
        )}
      </p>
      <Library subjects={subjects} priority={[...(data?.subjects ?? []), ...popular]} />
    </PersonalArea>
  );
}
