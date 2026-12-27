import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { inventoryTxnSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import { companyManagerIds } from "@/server/recipients";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "inventory.view");
    const { id } = await ctx.params;
    const item = await db.inventoryItem.findFirst({ where: { id, companyId: user.companyId } });
    if (!item) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const items = await db.inventoryTransaction.findMany({
      where: { itemId: id, companyId: user.companyId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return ok({ items });
  } catch (error) {
    if (error instanceof Error && error.message === "RETURN_QUANTITY")
      return fail("Sasia e kthyer tejkalon sasinë e caktuar.", 422);
    return handleError(error);
  }
}

export async function POST(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "inventory.manage");
    const { id } = await ctx.params;
    const body = inventoryTxnSchema.parse(await request.json());
    if (
      body.employeeId &&
      !(await db.employee.findFirst({ where: { id: body.employeeId, companyId: user.companyId } }))
    )
      throw new Error("FORBIDDEN");

    const item = await db.inventoryItem.findFirst({ where: { id, companyId: user.companyId } });
    if (!item) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    if ((body.type === "ASSIGN" || body.type === "RETURN") && !body.employeeId) {
      return fail("Zgjidhni një punonjës.");
    }

    let change = 0;
    if (body.type === "STOCK_IN" || body.type === "RETURN") change = Math.abs(body.quantity);
    else if (body.type === "STOCK_OUT" || body.type === "ASSIGN") change = -Math.abs(body.quantity);
    else change = body.quantity;

    const newQty = item.quantity + change;
    if (newQty < 0) return fail("Sasia në stok nuk mjafton.");

    const result = await db.$transaction(async (tx) => {
      const txn = await tx.inventoryTransaction.create({
        data: {
          companyId: user.companyId,
          itemId: id,
          type: body.type,
          quantityChange: change,
          previousQty: item.quantity,
          newQty,
          reason: body.reason,
          actorUserId: user.id,
          employeeId: body.employeeId,
        },
      });

      await tx.inventoryItem.update({
        where: { id, companyId: user.companyId, quantity: item.quantity },
        data: { quantity: newQty },
      });

      if (body.type === "ASSIGN" && body.employeeId) {
        await tx.equipmentAssignment.create({
          data: {
            companyId: user.companyId,
            itemId: id,
            employeeId: body.employeeId,
            quantity: Math.abs(body.quantity),
          },
        });
      }

      if (body.type === "RETURN" && body.employeeId) {
        const open = await tx.equipmentAssignment.findMany({
          where: { itemId: id, employeeId: body.employeeId, returnedAt: null, companyId: user.companyId },
          orderBy: { assignedAt: "asc" },
        });
        let remaining = Math.abs(body.quantity);
        for (const assignment of open) {
          if (!remaining) break;
          const returned = Math.min(remaining, assignment.quantity);
          await tx.equipmentAssignment.update({
            where: { id: assignment.id },
            data: returned === assignment.quantity ? { returnedAt: new Date() } : { quantity: { decrement: returned } },
          });
          remaining -= returned;
        }
        if (remaining) throw new Error("RETURN_QUANTITY");
      }

      return txn;
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "inventory.transaction",
      entity: "InventoryTransaction",
      entityId: result.id,
      metadata: { type: body.type, change },
      ip: request.headers.get("x-forwarded-for"),
    });

    if (newQty <= item.minimumQuantity) {
      const managers = await companyManagerIds(user.companyId);
      await Promise.all(
        managers.map((userId) =>
          notify({
            companyId: user.companyId,
            userId,
            type: "INVENTORY_LOW_STOCK",
            title: `Stok i ulët: ${item.name}`,
            body: `${item.name} tani ka ${newQty} ${item.unit} (minimumi ${item.minimumQuantity}).`,
            link: "/inventory",
            dedupeKey: `stock:${item.id}:${newQty}`,
            priority: "HIGH",
          }),
        ),
      );
    }

    return ok({ ...result, quantity: newQty }, 201);
  } catch (error) {
    if (error instanceof Error && error.message === "RETURN_QUANTITY")
      return fail("Sasia e kthyer tejkalon sasinë e caktuar.", 422);
    return handleError(error);
  }
}
