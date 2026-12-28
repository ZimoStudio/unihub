import { z } from "zod";

const email = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Invalid email format");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required"),
    email,
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const listingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(100, "Title must be 100 characters or fewer"),
  price: z
    .string()
    .trim()
    .min(1, "Price is required")
    .refine(
      (v) => /^\d+(\.\d{1,2})?$/.test(v),
      "Enter a valid price (e.g. 25 or 25.50)",
    )
    .refine((v) => Number(v) <= 99999999, "Price is too high"),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer"),
  categoryId: z.number({ message: "Select a category" }),
  condition: z.enum(["new", "like_new", "used"]),
  location: z.string().trim().max(100, "Location is too long"),
  listingType: z.enum(["used", "stock"]),
  stockQuantity: z
    .string()
    .trim()
    .regex(/^[1-9]\d*$/, "Quantity must be at least 1")
    .refine((v) => Number(v) <= 999999, "Quantity is too high"),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ListingFormValues = z.infer<typeof listingSchema>;

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name is required")
    .max(60, "Name is too long"),

  phone: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^(\+?60|0)1\d{8,9}$/.test(v.replace(/[\s-]/g, "")),
      "Enter a valid Malaysian mobile number (e.g. 012-345 6789)",
    ),

  aboutMe: z
    .string()
    .trim()
    .max(300, "About Me must be 300 characters or fewer"),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const forgotEmailSchema = z.object({ email });
export const resetCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
});
export const newPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ForgotEmailValues = z.infer<typeof forgotEmailSchema>;
export type ResetCodeValues = z.infer<typeof resetCodeSchema>;
export type NewPasswordValues = z.infer<typeof newPasswordSchema>;

export const studentCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
});
export type StudentCodeValues = z.infer<typeof studentCodeSchema>;
