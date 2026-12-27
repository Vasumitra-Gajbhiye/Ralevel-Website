import { courseStaffRoute } from "@/lib/course/content/staff";
import { pictureRequest, readPicture } from "@/lib/course/figures/read";
import { z } from "zod";

export const runtime = "nodejs";
export const POST = courseStaffRoute(pictureRequest.extend({ course: z.string() }), { routeKey: "figure" },
  (entry, ref) => readPicture(entry.edition.key, ref, true));
