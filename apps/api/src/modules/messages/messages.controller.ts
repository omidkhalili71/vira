import type { Response } from "express";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import { editMessageSchema, sendMessageSchema } from "./messages.validation.js";
import {
  deleteMessage,
  editMessage,
  getMessages,
  sendMessage,
} from "./messages.service.js";

export async function createMessage(req: AuthRequest, res: Response) {
  const parsed = sendMessageSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid message data",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const { message } = await sendMessage(
      req.userId!,
      String(req.params.conversationId),
      parsed.data.content,
      parsed.data.replyToId,
      parsed.data.imageUrl,
      parsed.data.audioUrl,
    );

    return res.status(201).json({ message });
  } catch (error) {
    if (error instanceof Error && error.message === "REPLY_MESSAGE_NOT_FOUND") {
      return res.status(404).json({
        message: "Reply message not found",
      });
    }

    console.error(error);
    return res.status(500).json({ message: "Could not send message" });
  }
}

export async function listMessages(req: AuthRequest, res: Response) {
  const rawLimit = req.query.limit;
  const limit = rawLimit === undefined ? 30 : Number(rawLimit);
  const cursor =
    typeof req.query.cursor === "string" ? req.query.cursor : undefined;

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({
      message: "Limit must be between 1 and 100",
    });
  }

  try {
    const result = await getMessages(
      req.userId!,
      String(req.params.conversationId),
      limit,
      cursor,
    );

    return res.json(result);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "CONVERSATION_ACCESS_DENIED"
    ) {
      return res.status(403).json({
        message: "You are not a member of this conversation",
      });
    }

    if (error instanceof Error && error.message === "INVALID_MESSAGE_CURSOR") {
      return res.status(400).json({ message: "Invalid message cursor" });
    }

    console.error(error);
    return res.status(500).json({ message: "Could not fetch messages" });
  }
}

export async function updateMessage(req: AuthRequest, res: Response) {
  const parsed = editMessageSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid message data",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const message = await editMessage(
      req.userId!,
      String(req.params.messageId),
      parsed.data.content,
    );

    return res.json({ message });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "MESSAGE_NOT_FOUND") {
        return res.status(404).json({ message: "Message not found" });
      }

      if (error.message === "MESSAGE_EDIT_FORBIDDEN") {
        return res
          .status(403)
          .json({ message: "You cannot edit this message" });
      }

      if (error.message === "MESSAGE_ALREADY_DELETED") {
        return res.status(409).json({ message: "Message already deleted" });
      }
    }

    console.error(error);
    return res.status(500).json({ message: "Could not edit message" });
  }
}

export async function removeMessage(req: AuthRequest, res: Response) {
  try {
    const message = await deleteMessage(
      req.userId!,
      String(req.params.messageId),
    );

    return res.json({ message });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "MESSAGE_NOT_FOUND") {
        return res.status(404).json({ message: "Message not found" });
      }

      if (error.message === "MESSAGE_DELETE_FORBIDDEN") {
        return res
          .status(403)
          .json({ message: "You cannot delete this message" });
      }

      if (error.message === "MESSAGE_ALREADY_DELETED") {
        return res.status(409).json({ message: "Message already deleted" });
      }
    }

    console.error(error);
    return res.status(500).json({ message: "Could not delete message" });
  }
}
