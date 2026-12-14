import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { env } from "@/lib/env";
import { runCompanyJobs } from "@/server/jobs";

export async function POST(request: NextRequest) {
  try {
    const secret = env.CRON_SECRET;
    const header = request.headers.get("authorization");
    if (!secret || header !== `Bearer ${secret}`) {
      return fail("I paautorizuar.", 401, "UNAUTHORIZED");
    }

    await db.attendanceRejection.deleteMany({where:{createdAt:{lt:new Date(Date.now()-30*86400000)}}});
    const companies = await db.company.findMany({
      select: { id: true, name: true, vehicleWarningDays: true, inventoryAlertEnabled: true },
    });

    const results: { companyId: string; status: string }[] = [];

    for (const company of companies) {
      const run = await db.jobRun.create({
        data: { companyId: company.id, jobName: "daily-reminders", status: "running" },
      });
      try {
        const details = await runCompanyJobs(company);
        await db.jobRun.update({
          where: { id: run.id },
          data: { status: "ok", finishedAt: new Date(), details },
        });
        results.push({ companyId: company.id, status: "ok" });
      } catch (error) {
        await db.jobRun.update({
          where: { id: run.id },
          data: {
            status: "error",
            finishedAt: new Date(),
            details: { message: error instanceof Error ? error.message : "error" },
          },
        });
        results.push({ companyId: company.id, status: "error" });
      }
    }

    return ok({ ran: companies.length, results });
  } catch (error) {
    return handleError(error);
  }
}
