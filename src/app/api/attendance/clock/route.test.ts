import { expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { saveSite } from "@/server/workplaces";
import { POST as saveRequest } from "@/app/api/workplaces/route";
import { db } from "@/lib/db";
import { POST } from "./route";
import { POST as correct } from "../route";
import { GET as monitor } from "../monitor/route";
import { requireUser } from "@/lib/auth/session";
import type { AuthUser } from "@/lib/auth/session";
vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
const request = (body: unknown) =>
  new NextRequest("https://example.org/api/attendance/clock", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
it("rejects missing auth, worker corrections and monitoring", async () => {
  vi.mocked(requireUser).mockRejectedValueOnce(new Error("UNAUTHORIZED"));
  expect((await POST(request({}))).status).toBe(401);
  vi.mocked(requireUser).mockResolvedValue({ role: "EMPLOYEE" } as AuthUser);
  expect((await correct(request({}))).status).toBe(403);
  expect((await saveRequest(request({}))).status).toBe(403);
  await expect(saveSite({})).rejects.toThrow("FORBIDDEN");
  expect((await monitor(request({}))).status).toBe(403);
});

it.runIf(process.env.GPS_TEST_DB === "1")(
  "checks assignment, concurrent requests, snapshots, hours and audit on PostgreSQL",
  async () => {
    const slug = crypto.randomUUID();
    const { id: companyId } = await db.company.create({
      data: { slug, name: slug },
    });
    try {
      const { id } = await db.user.create({
        data: {
          companyId,
          email: slug + "@example.org",
          passwordHash: "disabled",
          role: "EMPLOYEE",
        },
      });
      const { id: employeeId } = await db.employee.create({
        data: {
          companyId,
          userId: id,
          employeeNumber: slug,
          firstName: "A",
          lastName: "B",
          position: "A",
          hireDate: new Date(),
        },
      });
      const user = {
        companyId,
        id,
        employeeId,
        role: "EMPLOYEE",
        timezone: "UTC",
      } as AuthUser;
      vi.mocked(requireUser).mockResolvedValue(user);
      const point = {
        latitude: ((150 / 6371000) * 180) / Math.PI,
        longitude: 0,
        accuracy: 4,
        timestamp: Date.now(),
      };
      const send = (action = "in") => POST(request({ action, point }));
      expect((await send()).status).toBe(422);
      const where = { id: slug };
      await db.workplace.create({
        data: {
          id: slug,
          name: slug,
          address: slug,
          latitude: 0,
          longitude: 0,
          companyId,
          active: false,
          employees: { connect: { id: employeeId } },
        },
      });
      expect((await send()).status).toBe(422);
      await db.workplace.update({ where, data: { active: true } });
      expect((await send()).status).toBe(422);
      vi.mocked(requireUser).mockResolvedValue({ ...user, role: "ADMIN" });
      const site = {
        id: slug,
        latitude: 0,
        longitude: 0,
        address: slug,
        name: slug,
        radius: 200,
        workers: [employeeId],
        active: true,
        remove: false,
        requireCheckout: true,
      };
      expect(await saveSite(site)).toBeNull();
      vi.mocked(requireUser).mockResolvedValue(user);
      expect((await POST(request({ action: "in", point: null }))).status).toBe(
        422,
      );
      expect(
        (
          await POST(
            request({ action: "in", point: { ...point, accuracy: 51 } }),
          )
        ).status,
      ).toBe(422);

      expect((await send("out")).status).toBe(422);
      expect(
        (await Promise.all([send(), send()])).map((r) => r.status).sort(),
      ).toEqual([200, 422]);
      expect((await send("out")).status).toBe(422);
      const now = Date.now() + 8 * 3600000;
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(now);
      point.timestamp = now;
      expect((await send("out")).status).toBe(200);
      const record = await db.attendance.findFirstOrThrow({
        where: { employeeId },
      });
      expect(record.totalMinutes).toBe(480);
      expect(record.checkInGps).toMatchObject({ radius: 200 });
      expect(record.checkOutGps).toMatchObject({ radius: 200 });
      expect(
        await db.attendanceRejection.count({ where: { employeeId } }),
      ).toBe(8);
      vi.mocked(requireUser).mockResolvedValue({ ...user, role: "ADMIN" });
      expect(
        (
          await correct(
            request({
              employeeId,
              date: record.date.toISOString(),
              status: "PRESENT",
              clockIn: record.clockIn,
              clockOut: record.clockOut,
            }),
          )
        ).status,
      ).toBe(200);
      expect(await db.auditLog.count({ where: { companyId } })).toBe(1);
      const summary = await (
        await monitor(
          new Request(
            "https://example.org/?date=" +
              record.date.toISOString().slice(0, 10),
          ),
        )
      ).json();
      expect(summary.data.rows[0]).toMatchObject({
        daily: 480,
        weekly: 480,
        monthly: 480,
      });
      expect(await saveSite({ ...site, remove: true })).toBeNull();
      expect(
        await db.attendance.count({ where: { employeeId, workplaceId: slug } }),
      ).toBe(1);
    } finally {
      vi.useRealTimers();
      await db.auditLog.deleteMany({ where: { companyId } });
      await db.attendance.deleteMany({ where: { companyId } });
      await db.employee.deleteMany({ where: { companyId } });
      await db.workplace.deleteMany({ where: { companyId } });
      await db.user.deleteMany({ where: { companyId } });
      await db.company.delete({ where: { id: companyId } });
    }
  },
);

it.runIf(process.env.GPS_TEST_DB === "1")(
  "creates a workplace with 22 workers and rolls back invalid assignments",
  async () => {
    const slug = crypto.randomUUID();
    const { id: companyId } = await db.company.create({
      data: { slug, name: slug },
    });
    try {
      vi.mocked(requireUser).mockResolvedValue({
        companyId,
        role: "ADMIN",
      } as AuthUser);
      const workers = Array.from({ length: 22 }, () => crypto.randomUUID());
      await db.user.createMany({
        data: workers.map((id) => ({
          companyId,
          id,
          email: id + "@example.org",
          passwordHash: "disabled",
          role: "EMPLOYEE" as const,
        })),
      });
      await db.employee.createMany({
        data: workers.map((id) => ({
          id,
          companyId,
          userId: id,
          employeeNumber: id,
          firstName: "A",
          lastName: "B",
          position: "A",
          hireDate: new Date(),
        })),
      });
      const input = {
        id: "",
        name: "Prishtinë",
        address: "Adresa",
        latitude: 42.6,
        longitude: 21.1,
        radius: 500,
        active: true,
        requireCheckout: true,
        remove: false,
        workers,
      };
      expect((await saveRequest(request(input))).status).toBe(200);
      const { id } = await db.workplace.findFirstOrThrow({
        where: { companyId },
      });
      expect(
        await db.employee.count({ where: { companyId, workplaceId: id } }),
      ).toBe(22);
      vi.mocked(requireUser).mockResolvedValue({
        companyId,
        role: "SUPER_ADMIN",
      } as AuthUser);
      const repeated = await saveRequest(
        request({ ...input, id, workers: [...workers, workers[0]] }),
      );
      expect(repeated.status).toBe(200);
      const stale = await saveRequest(
        request({ ...input, id, workers: [workers[0], crypto.randomUUID()] }),
      );
      expect(stale.status).toBe(409);
      expect((await stale.json()).error.code).toBe("ASSIGNMENT_CONFLICT");
      expect(
        await db.employee.count({ where: { companyId, workplaceId: id } }),
      ).toBe(22);
    } finally {
      await db.employee.deleteMany({ where: { companyId } });
      await db.user.deleteMany({ where: { companyId } });
      await db.workplace.deleteMany({ where: { companyId } });
      await db.company.delete({ where: { id: companyId } });
    }
  },
);
