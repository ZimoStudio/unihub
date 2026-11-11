import { z } from "zod";

const email = z
  .string()
  .trim()
  .min(1, "Email wajib diisi")
  .email("Format email tak sah");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password wajib diisi"),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Nama penuh wajib diisi"),
    email,
    password: z.string().min(8, "Password minimum 8 aksara"),
    confirmPassword: z.string().min(1, "Sila sahkan password"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Password tak sama",
    path: ["confirmPassword"],
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
