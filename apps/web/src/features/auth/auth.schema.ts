import { z } from "zod";

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "ایمیل یا شماره موبایل الزامی است"),
  password: z.string().min(1, "رمز عبور الزامی است"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  displayName: z.string().trim().min(2, "نام باید حداقل ۲ کاراکتر باشد"),
  email: z.string().trim().email("ایمیل معتبر نیست").optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  password: z.string().min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد"),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;