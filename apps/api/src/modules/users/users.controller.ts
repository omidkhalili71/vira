import type { Response } from "express";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import { searchUsersSchema } from "./users.validation.js";
import { searchUsers } from "./users.service.js";

export async function searchUsersController(
  req: AuthRequest,
  res: Response
) {
  const parsed = searchUsersSchema.safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid search query",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const users = await searchUsers(
      req.userId!,
      parsed.data.search
    );

    return res.json({ users });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Could not search users",
    });
  }
}