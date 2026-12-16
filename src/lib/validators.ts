import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2, "Ingresá tu nombre completo"),
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  businessName: z.string().min(2, "Ingresá el nombre de tu negocio"),
  profession: z.string().min(2, "Ingresá tu rubro").optional(),
});

export const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(1, "Ingresá tu contraseña"),
});

export const serviceSchema = z.object({
  name: z.string().min(2, "El nombre es obligatorio"),
  description: z.string().max(300).optional().nullable(),
  durationMin: z.coerce.number().int().min(15).max(480),
  price: z.coerce.number().min(0), // en pesos/unidades; se convierte a centavos
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  active: z.boolean().optional(),
});

export const clientSchema = z.object({
  name: z.string().min(2, "El nombre es obligatorio"),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  phone: z.string().max(40).optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
});

export const appointmentCreateSchema = z.object({
  serviceId: z.string().min(1),
  clientId: z.string().min(1),
  startTime: z.string().datetime(),
  status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"]).optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
  paymentMethod: z.enum(["CASH", "TRANSFER", "CARD", "MERCADOPAGO"]).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export const appointmentUpdateSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"]).optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
  paymentMethod: z.enum(["CASH", "TRANSFER", "CARD", "MERCADOPAGO"]).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export const publicBookingSchema = z.object({
  serviceId: z.string().min(1, "Seleccioná un servicio"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Horario inválido"),
  clientName: z.string().min(2, "Ingresá tu nombre"),
  clientEmail: z.string().email("Email inválido").optional().or(z.literal("")),
  clientPhone: z.string().min(6, "Ingresá un teléfono de contacto"),
  notes: z.string().max(400).optional(),
});

export const settingsSchema = z.object({
  businessName: z.string().min(2),
  profession: z.string().min(2),
  currency: z.enum(["ARS", "USD", "EUR", "MXN", "CLP", "UYU"]),
  workStartHour: z.coerce.number().int().min(5).max(22),
  workEndHour: z.coerce.number().int().min(6).max(23),
  workDays: z.string().min(1),
});
