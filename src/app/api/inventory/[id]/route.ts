import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { inventoryUpdateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "inventory.manage");
    const { id } = await ctx.params;
    const body = inventoryUpdateSchema.parse(await request.json());

    const existing = await db.inventoryItem.findFirst({ where: { id, companyId: user.companyId } });
    if (!existing) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const updated = await db.inventoryItem.update({
      where: { id },
      data: {
        name: body.name,
        category: body.category,
        description: body.description,
        minimumQuantity: body.minimumQuantity,
        unit: body.unit,
        location: body.location,
        supplier: body.supplier,
        costCents: body.costCents,
        status: body.status,
        itemNumber: body.itemNumber,
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "inventory.updated",
      entity: "InventoryItem",
      entityId: id,
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "inventory.manage");
    const { id } = await ctx.params;
    const existing = await db.inventoryItem.findFirst({ where: { id, companyId: user.companyId } });
    if (!existing) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const updated = await db.inventoryItem.update({
      where: { id },
      data: { status: "DISCONTINUED" },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "inventory.deleted",
      entity: "InventoryItem",
      entityId: id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
