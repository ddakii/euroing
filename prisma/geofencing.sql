BEGIN;
-- AlterTable
ALTER TABLE "Employee" ADD COLUMN     "workplaceId" TEXT;

-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "checkInGps" JSONB,
ADD COLUMN     "checkOutGps" JSONB,
ADD COLUMN     "workplaceId" TEXT;

-- CreateTable
CREATE TABLE "Workplace" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "radius" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "requireCheckout" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workplace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceRejection" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttendanceRejection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Workplace_companyId_deletedAt_idx" ON "Workplace"("companyId", "deletedAt");

-- CreateIndex
CREATE INDEX "AttendanceRejection_createdAt_idx" ON "AttendanceRejection"("createdAt");

-- CreateIndex
CREATE INDEX "AttendanceRejection_employeeId_idx" ON "AttendanceRejection"("employeeId");

-- CreateIndex
CREATE INDEX "Employee_workplaceId_idx" ON "Employee"("workplaceId");

-- CreateIndex
CREATE INDEX "Attendance_workplaceId_idx" ON "Attendance"("workplaceId");

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_workplaceId_fkey" FOREIGN KEY ("workplaceId") REFERENCES "Workplace"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_workplaceId_fkey" FOREIGN KEY ("workplaceId") REFERENCES "Workplace"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Workplace" ADD CONSTRAINT "Workplace_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceRejection" ADD CONSTRAINT "AttendanceRejection_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
