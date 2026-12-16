import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

import { AppError, RateLimitError } from "@/lib/utils/errors";

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type ApiSuccess<T> = {
  ok: true;
  data: T;
};

export type ApiFailure = {
  ok: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string[]>;
  };
};

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json<ApiSuccess<T>>({ ok: true, data }, { status });
}

export function apiFailure(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string[]>,
  headers?: HeadersInit,
) {
  return NextResponse.json<ApiFailure>(
    { ok: false, error: { code, message, ...(fields ? { fields } : {}) } },
    { status, headers },
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof RateLimitError) {
    return apiFailure(429, error.code, error.message, undefined, {
      "Retry-After": String(error.retryAfterSeconds),
    });
  }

  if (error instanceof AppError) {
    return apiFailure(error.status, error.code, error.message, error.fieldErrors);
  }

  if (error instanceof ZodError) {
    return apiFailure(
      422,
      "VALIDATION_ERROR",
      "Please check the highlighted fields.",
      error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    const target = Array.isArray(error.meta?.target)
      ? error.meta.target.join(", ")
      : typeof error.meta?.target === "string"
        ? error.meta.target
        : "field";
    return apiFailure(
      409,
      "DUPLICATE_VALUE",
      `A record with this ${target} already exists. Please use a unique value.`,
    );
  }

  console.error("Unhandled API error", error);
  return apiFailure(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}

export async function readJson(request: Request, maxBytes = 256 * 1024): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new AppError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds maximum allowed size.");
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new AppError(400, "INVALID_JSON", "Unable to read request body.");
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds maximum allowed size.");
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new AppError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
}

export type { JsonValue };
