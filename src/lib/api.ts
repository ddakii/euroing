
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export type ApiOk<T> = {
  ok: true;
  data: T;
};

export type ApiErr = {
  ok: false;
  error: {
    code: string;
    message: string;
  };
};

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(
    { ok: true, data } satisfies ApiOk<T>,
    { status }
  );
}

export function fail(
  message: string,
  status = 400,
  code = "BAD_REQUEST"
) {
  return NextResponse.json(
    { ok: false, error: { code, message } } satisfies ApiErr,
    { status }
  );
}

export function handleError(error: unknown) {
  if (error instanceof ZodError) {
    const first =
      error.issues[0]?.message ??
      "Të dhënat e formularit janë të pavlefshme.";

    return fail(first, 422, "VALIDATION_ERROR");
  }

  if (error instanceof Error && error.message === "UNAUTHORIZED") {
    return fail("Duhet të identifikoheni.", 401, "UNAUTHORIZED");
  }

  if (error instanceof Error && error.message === "FORBIDDEN") {
    return fail("Nuk keni të drejtë për këtë veprim.", 403, "FORBIDDEN");
  }

  if (error instanceof Error && error.message === "NOT_FOUND") {
    return fail("Nuk u gjet.", 404, "NOT_FOUND");
  }

  console.error("[API INTERNAL ERROR]", error);

  return fail(
    "Ndodhi një gabim i papritur. Ju lutemi provoni përsëri.",
    500,
    "INTERNAL"
  );
}
