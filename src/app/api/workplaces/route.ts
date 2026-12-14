import { fail, handleError, ok } from "@/lib/api";
import { saveSite } from "@/server/workplaces";
import { Prisma } from "@prisma/client";

export async function POST(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
      "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Kërkesë e pavlefshme.", 403);
  try {
    const message = await saveSite(await request.json().catch(() => null));
    return message ? fail(message, 422) : ok(null);
  } catch (error) {
    if (
      error instanceof Error &&
      ["UNAUTHORIZED", "FORBIDDEN"].includes(error.message)
    )
      return handleError(error);
    const code =
      error instanceof Prisma.PrismaClientKnownRequestError
        ? error.code
        : "UNKNOWN";
    const ref = crypto.randomUUID().slice(0, 8);
    console.error("workplace.save", { ref, code });
    if (code === "P2025")
      return fail("Lokacioni nuk ekziston më. Rifreskoni listën.", 409);
    if (["P2028", "P2024", "P1008"].includes(code))
      return fail(
        "Koha e lidhjes me bazën e të dhënave mbaroi. Kontrolloni listën para se të provoni përsëri. (" +
          ref +
          ")",
        503,
      );
    if (["P2021", "P2022"].includes(code))
      return fail(
        "Skema e bazës së të dhënave nuk është përditësuar. (" + ref + ")",
        500,
      );
    return fail(
      "Ruajtja nuk u konfirmua. Kontrolloni listën. Kodi: " + ref,
      500,
    );
  }
}
