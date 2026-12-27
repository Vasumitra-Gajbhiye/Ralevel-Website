import { pictureRequest, readPicture } from "@/lib/course/figures/read";
import { courseSettings } from "@/lib/course/settings";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const input = pictureRequest.safeParse({ id: params.get("id"), revision: Number(params.get("revision")), use: params.get("use") });
  const picture = input.success && await readPicture(courseSettings.key, input.data, false);
  return Response.json(picture || null, { status: picture ? 200 : 404, headers: { "Cache-Control": "no-store" } });
}
