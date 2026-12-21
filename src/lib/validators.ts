import { z } from "zod";
import { normalizePhone } from "./scheduling";

const phoneField = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      if (!/^[+\d\s().-]+$/.test(val)) return false;
      const digits = normalizePhone(val);
      return digits.length >= 8 && digits.length <= 15;
    },
    {
      message:
        "Ingresá un teléfono válido (solo números, espacios, + o -, mínimo 8 dígitos)",
    }
  );

const requiredPhoneField = z
  .string()
  .trim()
  .min(1, "Ingresá un teléfono de contacto")
  .refine(
    (val) => {
      if (!/^[+\d\s().-]+$/.test(val)) return false;
      const digits = normalizePhone(val);
      return digits.length >= 8 && digits.length <= 15;
    },
    {
      message:
        "Ingresá un teléfono válido (solo números, espacios, + o -, mínimo 8 dígitos)",
    }
  );

export const registerSchema = z.object({
  name: z
    .string({ required_error: "Ingresá tu nombre completo" })
    .trim()
    .min(2, "Ingresá tu nombre completo (mínimo 2 caracteres)"),
  email: z
    .string({ required_error: "Ingresá tu email" })
    .trim()
    .email("Ingresá un email válido"),
  password: z
    .string({ required_error: "Ingresá una contraseña" })
    .min(6, "La contraseña debe tener al menos 6 caracteres"),
  businessName: z
    .string({ required_error: "Ingresá el nombre de tu negocio" })
    .trim()
    .min(2, "El nombre del negocio debe tener al menos 2 caracteres"),
  profession: z
    .string()
    .trim()
    .max(80, "El rubro no puede superar los 80 caracteres")
    .optional()
    .or(z.literal("")),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: "Ingresá tu email" })
    .trim()
    .email("Ingresá un email válido"),
  password: z
    .string({ required_error: "Ingresá tu contraseña" })
    .min(1, "Ingresá tu contraseña"),
});

export const serviceSchema = z.object({
  name: z
    .string({ required_error: "El nombre del servicio es obligatorio" })
    .trim()
    .min(2, "El nombre del servicio debe tener al menos 2 caracteres")
    .max(100, "El nombre no puede superar los 100 caracteres"),
  description: z
    .string()
    .trim()
    .max(300, "La descripción no puede superar los 300 caracteres")
    .optional()
    .nullable(),
  durationMin: z.coerce
    .number({ invalid_type_error: "La duración debe ser un número" })
    .int("La duración debe ser un número entero en minutos")
    .min(15, "La duración mínima es de 15 minutos")
    .max(480, "La duración máxima es de 480 minutos (8 horas)"),
  price: z.coerce
    .number({ invalid_type_error: "El precio debe ser un número válido" })
    .min(0, "El precio no puede ser negativo")
    .max(100_000_000, "El precio ingresado es demasiado alto"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color inválido")
    .optional(),
  active: z.boolean().optional(),
});

export const clientSchema = z.object({
  name: z
    .string({ required_error: "El nombre del cliente es obligatorio" })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(100, "El nombre no puede superar los 100 caracteres"),
  email: z
    .string()
    .trim()
    .email("Ingresá un email válido")
    .optional()
    .or(z.literal("")),
  phone: phoneField.optional().or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(500, "Las notas no pueden superar los 500 caracteres")
    .optional()
    .or(z.literal("")),
});

export const appointmentCreateSchema = z.object({
  serviceId: z.string().min(1, "Seleccioná un servicio"),
  clientId: z.string().min(1, "Seleccioná un cliente"),
  startTime: z.string().datetime("Fecha u horario inválido"),
  status: z
    .enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"], {
      errorMap: () => ({ message: "Estado de turno inválido" }),
    })
    .optional(),
  paymentStatus: z
    .enum(["UNPAID", "PAID", "REFUNDED"], {
      errorMap: () => ({ message: "Estado de pago inválido" }),
    })
    .optional(),
  paymentMethod: z
    .enum(["CASH", "TRANSFER", "CARD", "MERCADOPAGO"], {
      errorMap: () => ({ message: "Medio de pago inválido" }),
    })
    .optional()
    .nullable(),
  notes: z
    .string()
    .trim()
    .max(500, "Las notas no pueden superar los 500 caracteres")
    .optional()
    .nullable(),
});

export const appointmentUpdateSchema = z.object({
  startTime: z.string().datetime("Fecha u horario inválido").optional(),
  serviceId: z.string().min(1, "Servicio inválido").optional(),
  status: z
    .enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"], {
      errorMap: () => ({ message: "Estado de turno inválido" }),
    })
    .optional(),
  paymentStatus: z
    .enum(["UNPAID", "PAID", "REFUNDED"], {
      errorMap: () => ({ message: "Estado de pago inválido" }),
    })
    .optional(),
  paymentMethod: z
    .enum(["CASH", "TRANSFER", "CARD", "MERCADOPAGO"], {
      errorMap: () => ({ message: "Medio de pago inválido" }),
    })
    .optional()
    .nullable(),
  notes: z
    .string()
    .trim()
    .max(500, "Las notas no pueden superar los 500 caracteres")
    .optional()
    .nullable(),
});

export const publicBookingSchema = z.object({
  serviceId: z.string().min(1, "Seleccioná un servicio"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Seleccioná una fecha válida"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Seleccioná un horario válido"),
  clientName: z
    .string({ required_error: "Ingresá tu nombre" })
    .trim()
    .min(2, "Ingresá tu nombre completo (mínimo 2 caracteres)"),
  clientEmail: z
    .string()
    .trim()
    .email("Ingresá un email válido")
    .optional()
    .or(z.literal("")),
  clientPhone: requiredPhoneField,
  notes: z
    .string()
    .trim()
    .max(400, "Los comentarios no pueden superar los 400 caracteres")
    .optional(),
  website: z.string().optional(), // honeypot anti-bots
});

export const settingsSchema = z.object({
  businessName: z
    .string({ required_error: "El nombre del negocio es obligatorio" })
    .trim()
    .min(2, "El nombre del negocio debe tener al menos 2 caracteres")
    .max(80, "El nombre del negocio no puede superar los 80 caracteres"),
  profession: z
    .string({ required_error: "El rubro es obligatorio" })
    .trim()
    .min(2, "El rubro debe tener al menos 2 caracteres")
    .max(80, "El rubro no puede superar los 80 caracteres"),
  slug: z
    .string()
    .trim()
    .min(3, "El enlace público debe tener al menos 3 caracteres")
    .max(48, "El enlace público no puede superar los 48 caracteres")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "El enlace solo puede contener letras minúsculas, números y guiones"
    )
    .optional(),
  currency: z.enum(["ARS", "USD", "EUR", "MXN", "CLP", "UYU"], {
    errorMap: () => ({ message: "Moneda no soportada" }),
  }),
  timezone: z.string().min(3, "Zona horaria inválida").optional(),
  workStartHour: z.coerce
    .number({ invalid_type_error: "Hora de apertura inválida" })
    .int("La hora de apertura debe ser entera")
    .min(5, "La hora de apertura debe ser entre las 05:00 y las 22:00")
    .max(22, "La hora de apertura debe ser entre las 05:00 y las 22:00"),
  workEndHour: z.coerce
    .number({ invalid_type_error: "Hora de cierre inválida" })
    .int("La hora de cierre debe ser entera")
    .min(6, "La hora de cierre debe ser entre las 06:00 y las 23:00")
    .max(23, "La hora de cierre debe ser entre las 06:00 y las 23:00"),
  workDays: z
    .string()
    .trim()
    .min(1, "Elegí al menos un día laboral"),
});
