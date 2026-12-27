import type { Prisma } from "@prisma/client";
import { z } from "zod";
export async function storeUpload(tx: Prisma.TransactionClient, companyId: string, file: File) {
  z.file()
    .min(1)
    .max(8 * 1024 * 1024)
    .mime(["image/jpeg", "image/png", "application/pdf"])
    .parse(file);
  const content = new Uint8Array(await file.arrayBuffer());
  const signature =
    file.type === "image/png"
      ? [137, 80, 78, 71, 13, 10, 26, 10]
      : file.type === "image/jpeg"
        ? [255, 216, 255]
        : [37, 80, 68, 70, 45];
  z.literal(true).parse(signature.every((n, i) => content[i] === n));
  return tx.privateFile.create({
    data: { companyId, name: file.name.slice(0, 180), mime: file.type, content },
    select: { id: true },
  });
}
