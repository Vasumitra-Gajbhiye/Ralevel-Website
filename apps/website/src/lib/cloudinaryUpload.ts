import type { UploadThumbnailSection } from "@/types/resources2";
import { v2 as cloudinary } from "cloudinary";
import { createHash } from "crypto";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
  api_key: process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
});

const THUMBNAIL_FOLDER_MAP: Record<UploadThumbnailSection, string> = {
  books: "books_thumb",
  youtubeChannel: "youtube_thumb",
  youtubePlaylist: "playlist_thumb",
  featured: "featured_thumb",
};

function extensionFromMime(mime: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return "jpg";
  }
}

export function thumbnailFolderForSection(
  section: UploadThumbnailSection,
): string {
  return THUMBNAIL_FOLDER_MAP[section];
}

export function publicIdToThumbnailPath(
  publicId: string,
  extension: string,
): string {
  const withoutPrefix = publicId.replace(/^ralevel\//, "");
  return `/${withoutPrefix}.${extension}`;
}

type UploadImageOptions = {
  section: UploadThumbnailSection;
  slug: string;
  mimeType: string;
  uniqueId: string;
};

export async function uploadImageToCloudinary(
  buffer: Buffer,
  { section, slug, mimeType, uniqueId }: UploadImageOptions,
): Promise<{ path: string }> {
  const folder = thumbnailFolderForSection(section);
  const extension = extensionFromMime(mimeType);
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  const publicId = `ralevel/${folder}/${safeSlug}-${uniqueId}`;

  const result = await new Promise<{ public_id: string; format: string }>(
    (resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: "image",
          overwrite: false,
          invalidate: true,
        },
        (error, uploadResult) => {
          if (error) reject(error);
          else if (!uploadResult?.public_id) {
            reject(new Error("Cloudinary upload returned no public_id"));
          } else {
            resolve({
              public_id: uploadResult.public_id,
              format: uploadResult.format ?? extension,
            });
          }
        },
      );

      uploadStream.end(buffer);
    },
  );

  return {
    path: publicIdToThumbnailPath(result.public_id, result.format),
  };
}

type UploadBlogHeroOptions = {
  slug: string;
  mimeType: string;
  uniqueId: string;
};

export async function uploadBlogHeroToCloudinary(
  buffer: Buffer,
  { slug, mimeType, uniqueId }: UploadBlogHeroOptions,
): Promise<{ path: string }> {
  const extension = extensionFromMime(mimeType);
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  const publicId = `ralevel/blogs_hero/${safeSlug}-${uniqueId}`;

  const result = await new Promise<{ public_id: string; format: string }>(
    (resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: "image",
          overwrite: false,
          invalidate: true,
        },
        (error, uploadResult) => {
          if (error) reject(error);
          else if (!uploadResult?.public_id) {
            reject(new Error("Cloudinary upload returned no public_id"));
          } else {
            resolve({
              public_id: uploadResult.public_id,
              format: uploadResult.format ?? extension,
            });
          }
        },
      );

      uploadStream.end(buffer);
    },
  );

  return {
    path: publicIdToThumbnailPath(result.public_id, result.format),
  };
}

type UploadWriterAvatarOptions = {
  userId: string;
  mimeType: string;
  uniqueId: string;
};

export async function uploadWriterAvatarToCloudinary(
  buffer: Buffer,
  { userId, mimeType, uniqueId }: UploadWriterAvatarOptions,
): Promise<{ path: string }> {
  const extension = extensionFromMime(mimeType);
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, "-");
  const publicId = `ralevel/writer_avatars/${safeUserId}-${uniqueId}`;

  const result = await new Promise<{ public_id: string; format: string }>(
    (resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: "image",
          overwrite: false,
          invalidate: true,
        },
        (error, uploadResult) => {
          if (error) reject(error);
          else if (!uploadResult?.public_id) {
            reject(new Error("Cloudinary upload returned no public_id"));
          } else {
            resolve({
              public_id: uploadResult.public_id,
              format: uploadResult.format ?? extension,
            });
          }
        },
      );

      uploadStream.end(buffer);
    },
  );

  return {
    path: publicIdToThumbnailPath(result.public_id, result.format),
  };
}

type UploadTeamPhotoOptions = {
  memberKey: string;
  mimeType: string;
  uniqueId: string;
};

export async function uploadTeamPhotoToCloudinary(
  buffer: Buffer,
  { memberKey, mimeType, uniqueId }: UploadTeamPhotoOptions,
): Promise<{ path: string }> {
  const extension = extensionFromMime(mimeType);
  const safeKey = memberKey.replace(/[^a-zA-Z0-9_-]/g, "-") || "member";
  const publicId = `ralevel/team_avatars/${safeKey}-${uniqueId}`;

  const result = await new Promise<{ public_id: string; format: string }>(
    (resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: "image",
          overwrite: false,
          invalidate: true,
        },
        (error, uploadResult) => {
          if (error) reject(error);
          else if (!uploadResult?.public_id) {
            reject(new Error("Cloudinary upload returned no public_id"));
          } else {
            resolve({
              public_id: uploadResult.public_id,
              format: uploadResult.format ?? extension,
            });
          }
        },
      );

      uploadStream.end(buffer);
    },
  );

  return {
    path: publicIdToThumbnailPath(result.public_id, result.format),
  };
}

type UploadScholarshipLogoOptions = {
  key: string;
  mimeType: string;
  uniqueId: string;
};

export async function uploadScholarshipLogoToCloudinary(
  buffer: Buffer,
  { key, mimeType, uniqueId }: UploadScholarshipLogoOptions,
): Promise<{ path: string }> {
  const extension = extensionFromMime(mimeType);
  const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, "-") || "logo";
  const publicId = `ralevel/scholarship_logos/${safeKey}-${uniqueId}`;

  const result = await new Promise<{ public_id: string; format: string }>(
    (resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: "image",
          overwrite: false,
          invalidate: true,
        },
        (error, uploadResult) => {
          if (error) reject(error);
          else if (!uploadResult?.public_id) {
            reject(new Error("Cloudinary upload returned no public_id"));
          } else {
            resolve({
              public_id: uploadResult.public_id,
              format: uploadResult.format ?? extension,
            });
          }
        },
      );

      uploadStream.end(buffer);
    },
  );

  return {
    path: publicIdToThumbnailPath(result.public_id, result.format),
  };
}

/**
 * Named by content, so uploading the same image again (for example when a deck
 * is re-imported) returns the existing one.
 */
export async function uploadFlashcardImageToCloudinary(
  buffer: Buffer,
): Promise<{ path: string }> {
  const hash = createHash("sha256").update(buffer).digest("hex").slice(0, 32);

  const result = await new Promise<{ public_id: string; format: string }>(
    (resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            public_id: `ralevel/flashcard_images/${hash}`,
            resource_type: "image",
            allowed_formats: ["jpg", "png", "webp", "gif"],
            overwrite: false,
            transformation: { width: 1600, height: 1600, crop: "limit" },
          },
          (error, uploaded) => {
            if (error) reject(error);
            else if (!uploaded?.public_id || !uploaded.format) {
              reject(new Error("Cloudinary upload returned no image"));
            } else resolve({ public_id: uploaded.public_id, format: uploaded.format });
          },
        )
        .end(buffer);
    },
  );

  return { path: publicIdToThumbnailPath(result.public_id, result.format) };
}
