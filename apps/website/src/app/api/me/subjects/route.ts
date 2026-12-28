import { getCourses } from "@/lib/course/catalogue";
import { getStudySubjects } from "@/lib/data/study";
import { getUserProfile } from "@/lib/data/user-profile";
import { getAuthSession } from "@/lib/getAuthSession";
import { personalJson } from "@/lib/personal";
import { studentCourses } from "@/lib/student-courses";

export const dynamic = "force-dynamic";

/** The signed-in student's courses and subjects, for the pages that are built once for everyone. */
export async function GET() {
  try {
    if (!(await getAuthSession())) return personalJson({ error: "Sign in first" }, 401);
    const [profile, subjects, courses] = await Promise.all([getUserProfile(), getStudySubjects(), getCourses()]);
    return personalJson(profile && studentCourses(profile, subjects, courses));
  } catch (error) {
    console.error("Reading a student's subjects failed:", error);
    return personalJson({ error: "Something went wrong" }, 500);
  }
}
