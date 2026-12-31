import { z } from "zod";

const phoneRegex = /^\+?[1-9]\d{9,14}$/;

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2).max(50),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().regex(phoneRegex).optional(),
    password: z.string().min(8).max(72),
  })
  .refine((data) => data.email || data.phone, {
    message: "Email or phone is required",
    path: ["email"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1),
  password: z.string().min(1).max(72),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "نام نمایشی باید حداقل ۲ کاراکتر باشد")
    .max(50, "نام نمایشی حداکثر ۵۰ کاراکتر است")
    .optional(),
  phone: z
    .string()
    .trim()
    .refine((value) => value === "" || phoneRegex.test(value), {
      message: "شماره تلفن معتبر نیست",
    })
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .refine((value) => value === "" || value.startsWith("/uploads/"), {
      message: "آدرس تصویر پروفایل معتبر نیست",
    })
    .optional(),
});
