import { z } from "zod";

const isoDate = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);

export const employeeCreateSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  position: z.string().trim().min(1).max(120),
  departmentId: z.string().optional(),
  managerId: z.string().optional(),
  hireDate: isoDate,
  dateOfBirth: z.union([isoDate, z.literal("")]).optional(),
  address: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
  role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]).default("EMPLOYEE"),
  password: z.string().min(8),
});

export const employeeUpdateSchema = employeeCreateSchema.partial().extend({
  status: z.enum(["ACTIVE", "INACTIVE", "ON_LEAVE", "TERMINATED"]).optional(),
  isActive: z.boolean().optional(),
});
