import { z } from "zod";

export const CONTACT_LIMITS = { name: 80, email: 254, message: 2000 } as const;

// Each message is the fixed Spanish text shown under the submit button
// when the server rejects the input (status "invalid").
export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "FALTA EL NOMBRE")
    .max(CONTACT_LIMITS.name, "NOMBRE DEMASIADO LARGO"),
  email: z
    .string()
    .trim()
    .email("CORREO NO VÁLIDO")
    .max(CONTACT_LIMITS.email, "CORREO DEMASIADO LARGO"),
  message: z
    .string()
    .trim()
    .min(1, "FALTA EL MENSAJE")
    .max(CONTACT_LIMITS.message, "MENSAJE DEMASIADO LARGO"),
  website: z.string().max(0).optional(), // honeypot
});

export type ContactInput = z.infer<typeof contactSchema>;

export type ContactState =
  | { status: "idle" }
  | { status: "sent"; name: string }
  | { status: "invalid"; error: string }
  | { status: "error" };
