import bcrypt from "bcryptjs";
import { prisma } from "../../config/prisma.js";
import type { RegisterInput } from "./auth.validation.js";

export async function registerUser(input: RegisterInput) {
  const email = input.email?.toLowerCase();
  const phone = input.phone;

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])],
    },
    select: { id: true },
  });

  if (existingUser) {
    throw new Error("EMAIL_OR_PHONE_EXISTS");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  try {
    return await prisma.user.create({
      data: {
        displayName: input.displayName,
        email,
        phone,
        passwordHash,
      },
      select: {
        id: true,
        displayName: true,
        email: true,
        phone: true,
        createdAt: true,
      },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new Error("EMAIL_OR_PHONE_EXISTS");
    }

    throw error;
  }
}

import type { LoginInput } from "./auth.validation.js";

export async function loginUser(input: LoginInput) {
  const identifier = input.identifier.trim();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
    },
  });

  if (!user) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const isPasswordValid = await bcrypt.compare(
    input.password,
    user.passwordHash,
  );

  if (!isPasswordValid) {
    throw new Error("INVALID_CREDENTIALS");
  }

  return user;
}

import type { z } from "zod";
import type { updateProfileSchema } from "./auth.validation.js";

type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput,
) {
  const data: {
    displayName?: string;
    phone?: string | null;
    avatarUrl?: string | null;
  } = {};

  if (input.displayName !== undefined) {
    data.displayName = input.displayName;
  }

  if (input.phone !== undefined) {
    data.phone = input.phone === "" ? null : input.phone;
  }

  if (input.avatarUrl !== undefined) {
    data.avatarUrl = input.avatarUrl === "" ? null : input.avatarUrl;
  }

  try {
    return await prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        displayName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        createdAt: true,
        lastSeenAt: true,
      },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new Error("PHONE_EXISTS");
    }

    throw error;
  }
}
