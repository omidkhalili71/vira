import type { Request, Response } from "express";
import { registerSchema, updateProfileSchema } from "./auth.validation.js";
import { registerUser, updateUserProfile } from "./auth.service.js";
import { loginSchema } from "./auth.validation.js";
import { loginUser } from "./auth.service.js";
import { generateAccessToken } from "./auth.token.js";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import { prisma } from "../../config/prisma.js";

export async function register(req: Request, res: Response) {
  const result = registerSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid input",
      errors: result.error.flatten(),
    });
  }

  try {
    const user = await registerUser(result.data);

    return res.status(201).json({
      message: "Registration successful",
      user,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_OR_PHONE_EXISTS") {
      return res.status(409).json({
        message: "Email or phone already exists",
      });
    }

    console.error("Registration error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

export async function login(req: Request, res: Response) {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid input",
      errors: result.error.flatten(),
    });
  }

  try {
    const user = await loginUser(result.data);
    const accessToken = generateAccessToken(user.id);

    return res.status(200).json({
      message: "Login successful",
      accessToken,
      user: {
        id: user.id,
        displayName: user.displayName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({
        message: "Invalid email/phone or password",
      });
    }

    console.error("Login error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

export async function getMe(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: {
      id: true,
      displayName: true,
      email: true,
      phone: true,
      avatarUrl: true,
      createdAt: true,
    },
  });

  if (!user) {
    return res.status(404).json({
      message: "User not found",
    });
  }

  return res.json({ user });
}

export async function updateMe(req: AuthRequest, res: Response) {
  const result = updateProfileSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid input",
      errors: result.error.flatten(),
    });
  }
  if (!req.userId) {
    return res.status(401).json({
      message: "Authentication required",
    });
  }

  try {
    const user = await updateUserProfile(req?.userId, result.data);

    return res.status(200).json({
      message: "Profile updated successfully",
      user,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PHONE_EXISTS") {
      return res.status(409).json({
        message: "Phone number already exists",
      });
    }

    console.error("Update profile error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
