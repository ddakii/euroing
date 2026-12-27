import { it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireUser, type AuthUser } from "@/lib/auth/session";
import { GET as payments } from "@/app/api/payments/route";
import { GET as documents } from "@/app/api/documents/route";
import { GET as download } from "@/app/api/files/[...key]/route";
import { POST as schedule } from "@/app/api/schedule/route";
import { POST as tasks } from "@/app/api/tasks/route";
import { GET as search } from "@/app/api/search/route";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
const get = (query: string) => new NextRequest("https://example.org/api/?" + query);
function post(fields: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return new Request("https://example.org/api/", { method: "POST", body: data });
}

it.runIf(process.env.WORKFORCE_TEST_DB === "1")(
  "isolates employee filters, documents, downloads, assignments and team search across two tenants",
  async () => {
    const ids = [crypto.randomUUID(), crypto.randomUUID()];
    try {
      for (const id of ids) await db.company.create({ data: { id, slug: id, name: id } });
      async function hire(companyId: string) {
        const name = crypto.randomUUID();
        const user = await db.user.create({
          data: { companyId, email: name + "@example.org", passwordHash: "disabled", role: "EMPLOYEE" },
        });
        return db.employee.create({
          data: {
            companyId,
            userId: user.id,
            employeeNumber: name,
            firstName: name,
            lastName: "Test",
            position: "QA",
            hireDate: new Date(),
          },
        });
      }
      const me = await hire(ids[0]),
        other = await hire(ids[0]),
        foreign = await hire(ids[1]);
      for (const e of [other, foreign]) {
        await db.payment.create({
          data: {
            companyId: e.companyId,
            employeeId: e.id,
            payPeriod: "test",
            paymentDate: new Date(),
            grossCents: 500,
            netCents: 500,
          },
        });
        await db.document.create({
          data: {
            companyId: e.companyId,
            employeeId: e.id,
            ownerType: "EMPLOYEE",
            title: e.firstName,
            category: "test",
            mimeType: "application/pdf",
            sizeBytes: 0,
            fileKey: e.id,
            uploadedById: e.userId,
          },
        });
      }
      const actor = { companyId: me.companyId, id: me.userId, employeeId: me.id, role: "EMPLOYEE" } as AuthUser;
      vi.mocked(requireUser).mockResolvedValue(actor);
      for (const e of [other, foreign]) {
        expect((await (await payments(get("employeeId=" + e.id))).json()).data.total).toBe(0);
        expect((await (await documents(get("q=" + e.firstName))).json()).data.total).toBe(0);
        expect((await download(get(""), { params: Promise.resolve({ key: [e.id] }) })).status).toBe(404);
      }
      vi.mocked(requireUser).mockResolvedValue({ ...actor, role: "MANAGER" });
      expect((await (await search(get("q=" + other.firstName))).json()).data.employees).toHaveLength(0);
      vi.mocked(requireUser).mockResolvedValue({ ...actor, role: "ADMIN" });
      expect((await (await payments(get("employeeId=" + other.id))).json()).data.total).toBe(1);
      expect((await (await payments(get("employeeId=" + foreign.id))).json()).data.total).toBe(0);
      const shift = {
        date: "2028-02-14",
        kind: "SHIFT",
        target: foreign.id,
        repeat: "2",
        start: "08:00",
        end: "16:00",
      };
      expect((await schedule(post(shift))).status).toBe(404);
      expect((await schedule(post({ ...shift, target: other.id }))).status).toBe(200);
      expect((await schedule(post({ ...shift, target: other.id }))).status).toBe(409);
      expect(await db.workShift.count({ where: { employeeId: other.id } })).toBe(2);
      expect(
        (
          await tasks(
            post({
              action: "create",
              employeeId: foreign.id,
              project: "QA",
              title: "QA",
              detail: "",
              priority: "LOW",
              due: "2028-02-14",
            }),
          )
        ).ok,
      ).toBe(false);
    } finally {
      // Only records created with the two unique company IDs for this test.
      const where = { companyId: { in: ids } };
      await db.workShift.deleteMany({ where: { employee: where } });
      await db.auditLog.deleteMany({ where });
      await db.document.deleteMany({ where });
      await db.payment.deleteMany({ where });
      await db.employee.deleteMany({ where });
      await db.user.deleteMany({ where });
      await db.company.deleteMany({ where: { id: { in: ids } } });
    }
  },
  20000,
);
