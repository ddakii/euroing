import { z } from "zod";

const isoDate = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);

const emptyToUndef = (v: unknown) => (v === "" || v === null ? undefined : v);

export const paymentCreateSchema = z.object({
  employeeId: z.string().min(1),
  payPeriod: z.string().min(1),
  paymentDate: isoDate,
  grossCents: z.coerce.number().int().min(0).max(1000000000),
  bonusCents: z.number().int().min(0).max(100000000).default(0),
  overtimeMinutes: z.number().int().min(0).max(44640).default(0),
  overtimeRateCents: z.number().int().min(0).max(1000000).optional(),
  deductionCents: z.coerce.number().int().min(0).max(2147483647).optional().default(0),
  netCents: z.coerce.number().int().optional(),
  status: z.enum(["DRAFT", "PENDING", "PAID", "CANCELLED"]).optional(),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

export const paymentUpdateSchema = z.object({
  payPeriod: z.string().min(1).optional(),
  paymentDate: isoDate.optional(),
  grossCents: z.coerce.number().int().min(0).max(2147483647).optional(),
  deductionCents: z.coerce.number().int().min(0).max(2147483647).optional(),
  netCents: z.coerce.number().int().optional(),
  status: z.enum(["DRAFT", "PENDING", "PAID", "CANCELLED"]).optional(),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

export const attendanceUpsertSchema = z.object({
  employeeId: z.string().min(1),
  date: isoDate,
  clockIn: z.string().optional(),
  clockOut: z.string().optional(),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "HOLIDAY", "SICK", "VACATION"]),
  notes: z.string().optional(),
});

export const timeOffCreateSchema = z.object({
  employeeId: z.preprocess(emptyToUndef, z.string().optional()),
  type: z.enum(["VACATION", "PERSONAL", "SICK", "UNPAID", "OTHER"]),
  startDate: isoDate,
  endDate: isoDate,
  reason: z.string().optional(),
  attachmentKey: z.literal("").optional(),
});

export const timeOffReviewSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["APPROVED", "REJECTED", "CANCELLED"]),
  reviewNote: z.string().optional(),
});

export const requestCreateSchema = z.object({
  type: z.enum(["EQUIPMENT", "INVENTORY", "SCHEDULE", "TIME_OFF", "PAYMENT_QUESTION", "MAINTENANCE", "OTHER"]),
  title: z.string().min(1),
  description: z.string().min(1),
  priority: z.enum(["INFO", "LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  attachmentKey: z.literal("").optional(),
  inventoryItemId: z.preprocess(emptyToUndef, z.string().optional()),
  quantity: z.coerce.number().int().positive().optional(),
});

export const requestUpdateSchema = z.object({
  status: z.enum(["OPEN", "IN_REVIEW", "APPROVED", "REJECTED", "COMPLETED", "CANCELLED"]),
  reviewNote: z.string().optional(),
});

export const conversationCreateSchema = z.object({
  subject: z.string().optional(),
  participantIds: z.array(z.string().min(1)).min(1),
  body: z.string().min(1),
  attachmentKey: z.literal("").optional(),
});

export const messageCreateSchema = z.object({
  body: z.string().min(1),
  attachmentKey: z.literal("").optional(),
});

export const announcementCreateSchema = z.object({
  title: z.string().trim().min(1).max(150),
  message: z.string().trim().min(1).max(3000),
  audience: z.enum(["EVERYONE", "DEPARTMENT", "EMPLOYEES"]).optional(),
  departmentId: z.preprocess(emptyToUndef, z.string().optional()),
  priority: z.enum(["INFO", "LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  expiresAt: z.preprocess(emptyToUndef, isoDate.optional()),
});

export const inventoryCreateSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  description: z.string().optional(),
  quantity: z.coerce.number().int().min(0).optional().default(0),
  minimumQuantity: z.coerce.number().int().min(0).optional().default(0),
  unit: z.string().optional(),
  location: z.string().optional(),
  supplier: z.string().optional(),
  costCents: z.coerce.number().int().min(0).optional().default(0),
  itemNumber: z.string().optional(),
});

export const inventoryUpdateSchema = inventoryCreateSchema.partial().extend({
  status: z.enum(["ACTIVE", "INACTIVE", "DISCONTINUED"]).optional(),
});

export const inventoryTxnSchema = z.object({
  type: z.enum(["STOCK_IN", "STOCK_OUT", "TRANSFER", "ASSIGN", "RETURN", "ADJUSTMENT"]),
  quantity: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0),
  reason: z.string().min(1),
  employeeId: z.preprocess(emptyToUndef, z.string().optional()),
});

export const vehicleCreateSchema = z.object({
  vehicleNumber: z.string().optional(),
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.coerce.number().int(),
  licensePlate: z.string().min(1),
  vin: z.string().optional(),
  color: z.string().optional(),
  mileage: z.coerce.number().int().optional().default(0),
  departmentId: z.preprocess(emptyToUndef, z.string().optional()),
  status: z.enum(["ACTIVE", "INACTIVE", "MAINTENANCE", "SOLD"]).optional(),
  purchaseDate: z.preprocess(emptyToUndef, isoDate.optional()),
  registrationExpiresAt: z.preprocess(emptyToUndef, isoDate.optional()),
  insuranceExpiresAt: z.preprocess(emptyToUndef, isoDate.optional()),
  inspectionExpiresAt: z.preprocess(emptyToUndef, isoDate.optional()),
  roadTaxExpiresAt: z.preprocess(emptyToUndef, isoDate.optional()),
});

export const vehicleUpdateSchema = vehicleCreateSchema.partial();

export const maintenanceCreateSchema = z.object({
  vehicleId: z.string().min(1),
  serviceDate: isoDate,
  mileage: z.coerce.number().int().optional(),
  serviceType: z.string().min(1),
  description: z.string().optional(),
  costCents: z.coerce.number().int().min(0).optional().default(0),
  vendor: z.string().optional(),
  nextServiceDate: z.preprocess(emptyToUndef, isoDate.optional()),
  nextServiceMileage: z.coerce.number().int().optional(),
  invoiceKey: z.literal("").optional(),
});

export const notificationPatchSchema = z.object({
  id: z.string().optional(),
  all: z.boolean().optional(),
});

export const documentCreateSchema = z.object({
  ownerType: z.enum(["EMPLOYEE", "VEHICLE", "COMPANY", "REQUEST", "MAINTENANCE"]),
  employeeId: z.preprocess(emptyToUndef, z.string().optional()),
  vehicleId: z.preprocess(emptyToUndef, z.string().optional()),
  title: z.string().min(1),
  category: z.string().min(1),
  fileKey: z.literal("").optional(),
  mimeType: z.string().optional(),
  sizeBytes: z.coerce.number().int().optional(),
});

export const settingsUpdateSchema = z.object({
  dailyMinutes: z.number().int().min(1).max(1440).optional(),
  overtimeRateCents: z.number().int().min(0).max(1000000).optional(),
  name: z.string().trim().min(1).optional(),
  address: z.string().nullish(),
  phone: z.string().nullish(),
  email: z.string().nullish(),
  timezone: z
    .string()
    .refine((v) => {
      try {
        new Intl.DateTimeFormat("sq", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    })
    .optional(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  dateFormat: z.string().optional(),
  vacationAllowanceDays: z.coerce.number().int().min(0).max(366).optional(),
  vehicleWarningDays: z.array(z.coerce.number().int()).optional(),
  inventoryAlertEnabled: z.boolean().optional(),
});

export const userPatchSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "MANAGER", "EMPLOYEE"]).optional(),
  isActive: z.boolean().optional(),
});
