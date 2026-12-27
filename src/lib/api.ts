import { NextResponse } from "next/server";
import { z, ZodError } from "zod";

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
  return NextResponse.json({ ok: true, data } satisfies ApiOk<T>, { status });
}

export function fail(message: string, status = 400, code = "BAD_REQUEST") {
  return NextResponse.json({ ok: false, error: { code, message } } satisfies ApiErr, { status });
}

export function handleError(error: unknown) {
  if (error instanceof SyntaxError) return fail("Formati i pavlefshëm.", 400);
  if (error instanceof Error && "code" in error && ["P2002", "P2025", "P2034"].includes(String(error.code)))
    return fail("Konflikt me një regjistrim tjetër. Rifreskoni të dhënat.", 409);
  if (error instanceof ZodError) {
    const first = error.issues[0]?.message ?? "Të dhënat e formularit janë të pavlefshme.";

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

  return fail("Ndodhi një gabim i papritur. Ju lutemi provoni përsëri.", 500, "INTERNAL");
}

export function pagination(query: URLSearchParams) {
  for (const key of ["from", "to"]) if (query.get(key)) z.iso.date().parse(query.get(key));
  if (query.get("q")) z.string().max(250).parse(query.get("q"));
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(1000000)
    .parse(query.get("page") ?? 1);
  const take = Math.min(
    100,
    z.coerce
      .number()
      .int()
      .positive()
      .parse(query.get("take") ?? 20),
  );
  return { page, take };
}
