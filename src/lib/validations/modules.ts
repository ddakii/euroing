import { z } from "zod";

const emptyToUndef = (v: unknown) => (v === "" || v === null ? undefined : v);

export const paymentCreateSchema = z.object({
  employeeId: z.string().min(1),
  payPeriod: z.string().min(1),
  paymentDate: z.string().min(1),
  grossCents: z.coerce.number().int(),
  deductionCents: z.coerce.number().int().optional().default(0),
  netCents: z.coerce.number().int().optional(),
  status: z.enum(["DRAFT", "PENDING", "PAID", "CANCELLED"]).optional(),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

export const paymentUpdateSchema = z.object({
  payPeriod: z.string().min(1).optional(),
  paymentDate: z.string().min(1).optional(),
  grossCents: z.coerce.number().int().optional(),
  deductionCents: z.coerce.number().int().optional(),
  netCents: z.coerce.number().int().optional(),
  status: z.enum(["DRAFT", "PENDING", "PAID", "CANCELLED"]).optional(),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

export const attendanceUpsertSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().min(1),
  clockIn: z.string().optional(),
  clockOut: z.string().optional(),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "HOLIDAY", "SICK", "VACATION"]),
  notes: z.string().optional(),
});

export const timeOffCreateSchema = z.object({
  employeeId: z.preprocess(emptyToUndef, z.string().optional()),
  type: z.enum(["VACATION", "PERSONAL", "SICK", "UNPAID", "OTHER"]),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  reason: z.string().optional(),
  attachmentKey: z.string().optional(),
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
  attachmentKey: z.string().optional(),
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
  attachmentKey: z.string().optional(),
});

export const messageCreateSchema = z.object({
  body: z.string().min(1),
  attachmentKey: z.string().optional(),
});

export const announcementCreateSchema = z.object({
  title: z.string().min(1),
  message: z.string().min(1),
  audience: z.enum(["EVERYONE", "DEPARTMENT", "EMPLOYEES"]).optional(),
  departmentId: z.preprocess(emptyToUndef, z.string().optional()),
  priority: z.enum(["INFO", "LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  expiresAt: z.preprocess(emptyToUndef, z.string().optional()),
});

export const inventoryCreateSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  description: z.string().optional(),
  quantity: z.coerce.number().int().optional().default(0),
  minimumQuantity: z.coerce.number().int().optional().default(0),
  unit: z.string().optional(),
  location: z.string().optional(),
  supplier: z.string().optional(),
  costCents: z.coerce.number().int().optional().default(0),
  itemNumber: z.string().optional(),
});

export const inventoryUpdateSchema = inventoryCreateSchema.partial().extend({
  status: z.enum(["ACTIVE", "INACTIVE", "DISCONTINUED"]).optional(),
});

export const inventoryTxnSchema = z.object({
  type: z.enum(["STOCK_IN", "STOCK_OUT", "TRANSFER", "ASSIGN", "RETURN", "ADJUSTMENT"]),
  quantity: z.coerce.number().int(),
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
  purchaseDate: z.preprocess(emptyToUndef, z.string().optional()),
  registrationExpiresAt: z.preprocess(emptyToUndef, z.string().optional()),
  insuranceExpiresAt: z.preprocess(emptyToUndef, z.string().optional()),
  inspectionExpiresAt: z.preprocess(emptyToUndef, z.string().optional()),
  roadTaxExpiresAt: z.preprocess(emptyToUndef, z.string().optional()),
});

export const vehicleUpdateSchema = vehicleCreateSchema.partial();

export const maintenanceCreateSchema = z.object({
  vehicleId: z.string().min(1),
  serviceDate: z.string().min(1),
  mileage: z.coerce.number().int().optional(),
  serviceType: z.string().min(1),
  description: z.string().optional(),
  costCents: z.coerce.number().int().optional().default(0),
  vendor: z.string().optional(),
  nextServiceDate: z.preprocess(emptyToUndef, z.string().optional()),
  nextServiceMileage: z.coerce.number().int().optional(),
  invoiceKey: z.string().optional(),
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
  fileKey: z.string().optional(),
  mimeType: z.string().optional(),
  sizeBytes: z.coerce.number().int().optional(),
});

export const settingsUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  timezone: z.string().optional(),
  currency: z.string().optional(),
  dateFormat: z.string().optional(),
  vacationAllowanceDays: z.coerce.number().int().optional(),
  vehicleWarningDays: z.array(z.coerce.number().int()).optional(),
  inventoryAlertEnabled: z.boolean().optional(),
});

export const userPatchSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "MANAGER", "EMPLOYEE"]).optional(),
  isActive: z.boolean().optional(),
});
