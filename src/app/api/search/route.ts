import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { employeeVisibility, requestVisibility } from "@/server/scope";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (q.length < 2) return ok({ employees: [], vehicles: [], inventory: [], requests: [], messages: [] });

    const contains = { contains: q, mode: "insensitive" as const };

    const [employees, vehicles, inventory, requests, conversations] = await Promise.all([
      hasPermission(user.role, "employees.view")
        ? db.employee.findMany({
            where: {
              AND: [employeeVisibility(user)],
              OR: [{ firstName: contains }, { lastName: contains }, { employeeNumber: contains }, { phone: contains }],
            },
            select: { id: true, firstName: true, lastName: true, employeeNumber: true, position: true },
            take: 8,
          })
        : Promise.resolve([]),
      hasPermission(user.role, "vehicles.view")
        ? db.vehicle.findMany({
            where: {
              companyId: user.companyId,
              OR: [{ vehicleNumber: contains }, { licensePlate: contains }, { make: contains }, { model: contains }],
            },
            select: { id: true, vehicleNumber: true, licensePlate: true, make: true, model: true },
            take: 8,
          })
        : Promise.resolve([]),
      hasPermission(user.role, "inventory.view")
        ? db.inventoryItem.findMany({
            where: {
              companyId: user.companyId,
              OR: [{ name: contains }, { itemNumber: contains }, { category: contains }],
            },
            select: { id: true, name: true, itemNumber: true, quantity: true },
            take: 8,
          })
        : Promise.resolve([]),
      hasPermission(user.role, "requests.view_own")
        ? db.generalRequest.findMany({
            where: {
              ...requestVisibility(user),
              OR: [{ title: contains }, { description: contains }],
            },
            select: { id: true, title: true, status: true, type: true },
            take: 8,
          })
        : Promise.resolve([]),
      hasPermission(user.role, "messages.use")
        ? db.conversation.findMany({
            where: {
              companyId: user.companyId,
              participants: { some: { userId: user.id } },
              OR: [{ subject: contains }, { messages: { some: { body: contains } } }],
            },
            select: { id: true, subject: true, lastMessageAt: true },
            take: 8,
          })
        : Promise.resolve([]),
    ]);

    return ok({ employees, vehicles, inventory, requests, messages: conversations });
  } catch (error) {
    return handleError(error);
  }
}
