import { NextRequest } from "next/server";
import type { InventoryStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { inventoryCreateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "inventory.view");
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() ?? "";
    const status = searchParams.get("status") ?? undefined;
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const take = Math.min(100, Math.max(1, Number(searchParams.get("take") ?? 20)));

    const where = {
      companyId: user.companyId,
      ...(status ? { status: status as InventoryStatus } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { itemNumber: { contains: q, mode: "insensitive" as const } },
              { category: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.inventoryItem.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (page - 1) * take,
        take,
      }),
      db.inventoryItem.count({ where }),
    ]);

    return ok({
      items: items.map((item) => ({
        ...item,
        lowStock: item.quantity <= item.minimumQuantity,
      })),
      total,
      page,
      take,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "inventory.manage");
    const body = inventoryCreateSchema.parse(await request.json());

    const count = await db.inventoryItem.count({ where: { companyId: user.companyId } });
    const itemNumber = body.itemNumber?.trim() || `ART-${String(count + 1).padStart(3, "0")}`;

    const created = await db.inventoryItem.create({
      data: {
        companyId: user.companyId,
        itemNumber,
        name: body.name,
        category: body.category,
        description: body.description,
        quantity: body.quantity ?? 0,
        minimumQuantity: body.minimumQuantity ?? 0,
        unit: body.unit ?? "copë",
        location: body.location,
        supplier: body.supplier,
        costCents: body.costCents ?? 0,
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "inventory.created",
      entity: "InventoryItem",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}
