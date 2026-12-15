import "server-only";

import { createHash } from "node:crypto";

import { cloudinaryConfig } from "@/lib/env";

const PLACEHOLDER = "/placeholder-product.svg";
const PLACEHOLDER_ALT = "/placeholder-product-alt.svg";

export function cloudinaryEnabled(): boolean {
  return cloudinaryConfig.isConfigured;
}

/**
 * Storefront image URL. Seeded/demo images use a `local:` public id and fall back
 * to the bundled placeholder so the app renders without Cloudinary credentials.
 */
export function imageUrl(
  publicId: string | null | undefined,
  width: number,
  options: { alt?: boolean } = {},
): string {
  if (!publicId) return options.alt ? PLACEHOLDER_ALT : PLACEHOLDER;
  if (publicId.startsWith("/api/")) return publicId;
  if (publicId.startsWith("db:")) return `/api/images/${publicId.slice(3)}`;
  if (publicId.startsWith("local:")) return publicId.slice("local:".length);
  if (publicId.startsWith("data:")) {
    return /^data:image\/(jpeg|jpg|png|webp|avif);base64,/i.test(publicId)
      ? publicId
      : options.alt
        ? PLACEHOLDER_ALT
        : PLACEHOLDER;
  }
  if (publicId.startsWith("http://") || publicId.startsWith("https://")) return publicId;
  if (publicId.startsWith("img_")) return `/api/images/${publicId}`;

  if (cloudinaryConfig.cloudName && cloudinaryConfig.cloudName !== "gm-garments-test") {
    const transform = `f_auto,q_auto,c_fill,w_${width},dpr_auto`;
    return `https://res.cloudinary.com/${cloudinaryConfig.cloudName}/image/upload/${transform}/${publicId}`;
  }

  return `/api/images/${publicId}`;
}

export type SignedUpload = {
  uploadUrl: string;
  fields: Record<string, string>;
  publicIdHint: string;
  maxBytes: number;
  allowedFormats: string[];
};

/**
 * Cloudinary signed upload parameters. The browser posts directly to Cloudinary,
 * so the API secret never leaves the server.
 */
export function signUpload(input: {
  folder?: string;
  resourceType?: "image";
  tags?: string[];
}): SignedUpload {
  if (!cloudinaryConfig.isConfigured) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.",
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = input.folder?.trim() || cloudinaryConfig.folder;

  const params: Record<string, string> = {
    folder,
    timestamp: String(timestamp),
  };

  if (input.tags?.length) {
    params.tags = input.tags.join(",").slice(0, 200);
  }

  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  const signature = createHash("sha1")
    .update(`${toSign}${cloudinaryConfig.apiSecret}`)
    .digest("hex");

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`,
    fields: {
      ...params,
      api_key: cloudinaryConfig.apiKey as string,
      signature,
    },
    publicIdHint: folder,
    maxBytes: 8 * 1024 * 1024,
    allowedFormats: ["jpg", "jpeg", "png", "webp", "avif"],
  };
}

/**
 * Deletion signatures must be generated per asset so a leaked signature cannot
 * delete arbitrary media.
 */
export function signDestroy(publicId: string): { signature: string; timestamp: string } {
  if (!cloudinaryConfig.isConfigured) {
    throw new Error("Cloudinary is not configured.");
  }

  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHash("sha1")
    .update(`public_id=${publicId}&timestamp=${timestamp}${cloudinaryConfig.apiSecret}`)
    .digest("hex");

  return { signature, timestamp };
}

/**
 * Best-effort asset removal. DB deletion must not depend on Cloudinary being
 * reachable, so failures are reported rather than thrown.
 */
export async function destroyCloudinaryAsset(publicId: string): Promise<boolean> {
  if (!cloudinaryEnabled() || publicId.startsWith("local:")) return false;

  try {
    const { signature, timestamp } = signDestroy(publicId);
    const body = new URLSearchParams({
      public_id: publicId,
      timestamp,
      api_key: cloudinaryConfig.apiKey as string,
      signature,
    });

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/destroy`,
      { method: "POST", body, signal: AbortSignal.timeout(8000) },
    );

    return response.ok;
  } catch (error) {
    console.error("Cloudinary destroy failed", error);
    return false;
  }
}
