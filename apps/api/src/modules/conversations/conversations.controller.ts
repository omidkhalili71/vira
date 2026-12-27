import type { Response } from "express";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import {
  addGroupMemberSchema,
  createDirectSchema,
  createGroupSchema,
  removeGroupMemberSchema,
  transferOwnershipSchema,
} from "./conversations.validation.js";
import {
  addGroupMember,
  createDirectConversation,
  createGroupConversation,
  getUserConversations,
  hideDirectConversation,
  leaveGroup,
  removeGroupMember,
  transferGroupOwnership,
} from "./conversations.service.js";
import { Server } from "socket.io";

export async function createDirect(req: AuthRequest, res: Response) {
  const result = createDirectSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid input",
      errors: result.error.flatten(),
    });
  }

  try {
    const conversation = await createDirectConversation(
      req.userId!,
      result.data,
    );

    const io = req.app.get("io") as Server;
    const conversationId = conversation.id;

    // اضافه کردن تمام Socketهای دو کاربر به Room گفتگو
    for (const member of conversation.members) {
      const userRoom = `user:${member.userId}`;

      io.in(userRoom).socketsJoin(conversationId);

      // اطلاع‌رسانی برای به‌روزرسانی لیست گفتگوها
      io.to(userRoom).emit("conversations_updated", {
        conversationId,
      });
    }

    return res.status(200).json({ conversation });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "CANNOT_CHAT_WITH_SELF") {
        return res.status(400).json({ message: "Cannot chat with yourself" });
      }

      if (error.message === "TARGET_USER_NOT_FOUND") {
        return res.status(404).json({ message: "User not found" });
      }
    }

    console.error("Create direct conversation error:", error);

    return res.status(500).json({ message: "Internal server error" });
  }
}

export async function createGroup(req: AuthRequest, res: Response) {
  const result = createGroupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid input",
      errors: result.error.flatten(),
    });
  }

  try {
    const conversation = await createGroupConversation(
      req.userId!,
      result.data,
    );

    const io = req.app.get("io") as Server;
    const conversationId = conversation.id;

    for (const member of conversation.members) {
      const userRoom = `user:${member.userId}`;

      io.in(userRoom).socketsJoin(conversationId);

      io.to(userRoom).emit("conversations_updated", {
        conversationId,
      });
    }

    return res.status(201).json({ conversation });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "GROUP_NEEDS_OTHER_MEMBERS") {
        return res.status(400).json({
          message: "A group must have at least one other member",
        });
      }

      if (error.message === "SOME_MEMBERS_NOT_FOUND") {
        return res.status(404).json({
          message: "One or more users were not found",
        });
      }
    }

    console.error("Create group error:", error);

    return res.status(500).json({ message: "Internal server error" });
  }
}

export async function getConversations(req: AuthRequest, res: Response) {
  try {
    const conversations = await getUserConversations(req.userId!);

    return res.json({ conversations });
  } catch (error) {
    console.error("Get conversations error:", error);

    return res.status(500).json({ message: "Internal server error" });
  }
}

export async function addGroupMemberController(
  req: AuthRequest,
  res: Response,
) {
  const parsed = addGroupMemberSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid member data",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const member = await addGroupMember(
      req.userId!,
      String(req.params.conversationId),
      parsed.data.userId,
    );

    const io = req.app.get("io") as Server;
    const newMemberRoom = `user:${parsed.data.userId}`;
    const conversationId = String(req.params.conversationId);

    io.in(newMemberRoom).socketsJoin(conversationId);

    io.to(newMemberRoom).emit("conversations_updated", {
      conversationId,
    });

    return res.status(201).json({ member });
  } catch (error) {
    if (!(error instanceof Error)) {
      return res.status(500).json({
        message: "Could not add group member",
      });
    }

    const errors: Record<string, { status: number; message: string }> = {
      CONVERSATION_NOT_FOUND: {
        status: 404,
        message: "Conversation not found",
      },
      NOT_A_GROUP: {
        status: 400,
        message: "This conversation is not a group",
      },
      GROUP_PERMISSION_DENIED: {
        status: 403,
        message: "You cannot add members to this group",
      },
      USER_NOT_FOUND: {
        status: 404,
        message: "User not found",
      },
      USER_ALREADY_MEMBER: {
        status: 409,
        message: "User is already a member",
      },
    };

    const knownError = errors[error.message];

    if (knownError) {
      return res.status(knownError.status).json({
        message: knownError.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Could not add group member",
    });
  }
}

export async function removeGroupMemberController(
  req: AuthRequest,
  res: Response,
) {
  const parsed = removeGroupMemberSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid member data",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const result = await removeGroupMember(
      req.userId!,
      String(req.params.conversationId),
      parsed.data.userId,
    );

    return res.json(result);
  } catch (error) {
    if (!(error instanceof Error)) {
      return res.status(500).json({
        message: "Could not remove group member",
      });
    }

    const errors: Record<string, { status: number; message: string }> = {
      CONVERSATION_NOT_FOUND: {
        status: 404,
        message: "Conversation not found",
      },
      NOT_A_GROUP: {
        status: 400,
        message: "This conversation is not a group",
      },
      GROUP_PERMISSION_DENIED: {
        status: 403,
        message: "You cannot remove this member",
      },
      USER_NOT_MEMBER: {
        status: 404,
        message: "User is not a member",
      },
      CANNOT_REMOVE_OWNER: {
        status: 403,
        message: "Group owner cannot be removed",
      },
    };

    const knownError = errors[error.message];

    if (knownError) {
      return res.status(knownError.status).json({
        message: knownError.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Could not remove group member",
    });
  }
}

export async function leaveGroupController(req: AuthRequest, res: Response) {
  try {
    const result = await leaveGroup(
      req.userId!,
      String(req.params.conversationId),
    );

    return res.json(result);
  } catch (error) {
    if (!(error instanceof Error)) {
      return res.status(500).json({
        message: "Could not leave group",
      });
    }

    const errors: Record<string, { status: number; message: string }> = {
      CONVERSATION_NOT_FOUND: {
        status: 404,
        message: "Conversation not found",
      },
      NOT_A_GROUP: {
        status: 400,
        message: "This conversation is not a group",
      },
      USER_NOT_MEMBER: {
        status: 404,
        message: "You are not a member of this group",
      },
      OWNER_CANNOT_LEAVE: {
        status: 403,
        message: "Group owner must transfer ownership before leaving",
      },
    };

    const knownError = errors[error.message];

    if (knownError) {
      return res.status(knownError.status).json({
        message: knownError.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Could not leave group",
    });
  }
}

export async function transferOwnershipController(
  req: AuthRequest,
  res: Response,
) {
  const parsed = transferOwnershipSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid ownership data",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const result = await transferGroupOwnership(
      req.userId!,
      String(req.params.conversationId),
      parsed.data.newOwnerId,
    );

    return res.json(result);
  } catch (error) {
    if (!(error instanceof Error)) {
      return res.status(500).json({
        message: "Could not transfer ownership",
      });
    }

    const errors: Record<string, { status: number; message: string }> = {
      CONVERSATION_NOT_FOUND: {
        status: 404,
        message: "Conversation not found",
      },
      NOT_A_GROUP: {
        status: 400,
        message: "This conversation is not a group",
      },
      OWNER_PERMISSION_REQUIRED: {
        status: 403,
        message: "Only the owner can transfer ownership",
      },
      USER_NOT_MEMBER: {
        status: 404,
        message: "New owner is not a group member",
      },
      ALREADY_OWNER: {
        status: 400,
        message: "User is already the owner",
      },
    };

    const knownError = errors[error.message];

    if (knownError) {
      return res.status(knownError.status).json({
        message: knownError.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Could not transfer ownership",
    });
  }
}

export async function hideDirectConversationController(
  req: AuthRequest,
  res: Response,
) {
  try {
    await hideDirectConversation(
      req.userId!,
      String(req.params.conversationId),
    );

    const io = req.app.get("io") as Server;

    io.to(`user:${req.userId}`).emit("conversations_updated", {
      conversationId: String(req.params.conversationId),
    });

    return res.json({ message: "Conversation deleted successfully" });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "DIRECT_CONVERSATION_NOT_FOUND"
    ) {
      return res.status(404).json({
        message: "Direct conversation not found",
      });
    }

    console.error("Hide direct conversation error:", error);

    return res.status(500).json({
      message: "Could not delete conversation",
    });
  }
}
