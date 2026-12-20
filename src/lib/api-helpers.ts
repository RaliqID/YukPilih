import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DomainError } from "./poll-service";

export function apiOk<T>(data: T, status = 200, headers?: HeadersInit) {
  return NextResponse.json({ data }, { status, headers });
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
  headers?: HeadersInit,
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    { status, headers },
  );
}

export function handleRouteError(err: unknown) {
  if (err instanceof DomainError) {
    return apiError(err.statusCode, err.code, err.message, err.details);
  }
  if (err instanceof ZodError) {
    return apiError(
      422,
      "validation_error",
      err.issues[0]?.message ?? "Validasi input gagal.",
      err.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
        code: i.code,
      })),
    );
  }
  if (err instanceof SyntaxError) {
    return apiError(400, "invalid_json", "Format JSON pada body request tidak valid.");
  }
  console.error("[YukPilih API Error]", err);
  return apiError(500, "internal_error", "Terjadi kesalahan internal server.");
}
