import { uploadFlashcardImageToCloudinary } from "@/lib/cloudinaryUpload";
import { authorizeFlashcards, jsonError } from "@/lib/flashcards/api";
import { FLASHCARD_IMAGE_TYPES, MAX_FLASHCARD_IMAGE_BYTES } from "@/lib/flashcards/text";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  // An Anki import can bring a few hundred images at once.
  const actor = await authorizeFlashcards(req, { write: true, routeKey: "image", limit: 600 });
  if (actor instanceof Response) return actor;

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) return jsonError("Missing file");
  if (!FLASHCARD_IMAGE_TYPES.includes(file.type)) {
    return jsonError("Images must be JPEG, PNG, WebP or GIF");
  }
  if (file.size > MAX_FLASHCARD_IMAGE_BYTES) return jsonError("Images can be 5 MB at most");

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    return NextResponse.json(await uploadFlashcardImageToCloudinary(buffer));
  } catch (error) {
    console.error("Flashcard image upload error:", error);
    return jsonError("Upload failed", 500);
  }
}
