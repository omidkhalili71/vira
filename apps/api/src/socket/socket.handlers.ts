import type { Server } from "socket.io";
import { z } from "zod";

import type { AuthenticatedSocket } from "./socket.auth.js";
import {
  deleteMessage,
  editMessage,
  markMessagesAsRead,
  sendMessage,
} from "../modules/messages/messages.service.js";
import { sendMessageSchema } from "../modules/messages/messages.validation.js";
import { prisma } from "../config/prisma.js";

const socketMessageSchema = z
  .object({
    conversationId: z.string().min(1),
    content: z.string().trim().max(5000).default(""),
    imageUrl: z
      .string()
      .trim()
      .startsWith("/uploads/")
      .max(255)
      .optional(),
    audioUrl: z
      .string()
      .trim()
      .startsWith("/uploads/")
      .max(255)
      .optional(),
    replyToId: z.string().min(1).optional(),
  })
  .refine(
    (data) =>
      data.content.length > 0 || Boolean(data.imageUrl) || Boolean(data.audioUrl),
    {
      message: "Message content, image or audio is required",
      path: ["content"],
    },
  );

type SendMessageAck = (result: {
  success: boolean;
  message?: unknown;
  error?: string;
}) => void;

export function registerMessageHandlers(
  io: Server,
  socket: AuthenticatedSocket,
) {
  const typingConversations = new Set<string>();

  function stopTyping(conversationId: string) {
    if (!typingConversations.has(conversationId)) return;

    typingConversations.delete(conversationId);

    socket.to(conversationId).emit("user_stopped_typing", {
      conversationId,
      userId: socket.userId,
    });
  }
  socket.on("start_typing", async (payload: unknown) => {
    const parsed = z
      .object({
        conversationId: z.string().min(1),
      })
      .safeParse(payload);

    if (!parsed.success || !socket.userId) return;

    const { conversationId } = parsed.data;

    const membership = await prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: socket.userId,
        },
      },
    });

    if (!membership) return;
    typingConversations.add(conversationId);

    socket.to(conversationId).emit("user_typing", {
      conversationId,
      userId: socket.userId,
    });
  });

  socket.on("stop_typing", async (payload: unknown) => {
    const parsed = z
      .object({
        conversationId: z.string().min(1),
      })
      .safeParse(payload);

    if (!parsed.success || !socket.userId) return;

    const { conversationId } = parsed.data;

    const membership = await prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: socket.userId,
        },
      },
    });

    if (!membership) return;

    stopTyping(conversationId);
  });
  socket.on("edit_message", async (payload: unknown, ack?: SendMessageAck) => {
    const parsed = z
      .object({
        messageId: z.string().min(1),
        content: sendMessageSchema.shape.content,
      })
      .safeParse(payload);

    if (!parsed.success || !socket.userId) {
      ack?.({ success: false, error: "INVALID_MESSAGE_DATA" });
      return;
    }

    try {
      const message = await editMessage(
        socket.userId,
        parsed.data.messageId,
        parsed.data.content,
      );

      io.to(message.conversationId).emit("message_updated", message);

      ack?.({ success: true, message });
    } catch (error) {
      const errorCode =
        error instanceof Error ? error.message : "MESSAGE_EDIT_FAILED";

      ack?.({ success: false, error: errorCode });
    }
  });
  socket.on(
    "delete_message",
    async (payload: unknown, ack?: SendMessageAck) => {
      const parsed = z
        .object({
          messageId: z.string().min(1),
        })
        .safeParse(payload);

      if (!parsed.success || !socket.userId) {
        ack?.({ success: false, error: "INVALID_MESSAGE_DATA" });
        return;
      }

      try {
        const message = await deleteMessage(
          socket.userId,
          parsed.data.messageId,
        );

        io.to(message.conversationId).emit("message_deleted", message);

        ack?.({ success: true, message });
      } catch (error) {
        const errorCode =
          error instanceof Error ? error.message : "MESSAGE_DELETE_FAILED";

        ack?.({ success: false, error: errorCode });
      }
    },
  );

  socket.on("send_message", async (payload: unknown, ack?: SendMessageAck) => {
    const parsed = socketMessageSchema.safeParse(payload);

    if (!parsed.success) {
      ack?.({
        success: false,
        error: "INVALID_MESSAGE_DATA",
      });
      return;
    }

    if (!socket.userId) {
      ack?.({
        success: false,
        error: "UNAUTHORIZED",
      });
      return;
    }

    try {
      const { conversationId, content, replyToId, imageUrl, audioUrl } =
        parsed.data;

      stopTyping(conversationId);

      const { message, reactivatedUserIds } = await sendMessage(
        socket.userId,
        conversationId,
        content,
        replyToId,
        imageUrl,
        audioUrl,
      );

      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        select: {
          type: true,
          members: {
            select: {
              userId: true,
              clearedAt: true,
            },
          },
        },
      });

      if (conversation?.type === "DIRECT") {
        // ارسال بر اساس مرز دید هر عضو، مستقل از Room گفتگو.
        const createdAt = new Date(message.createdAt).getTime();

        for (const member of conversation.members) {
          const clearedAtTime = member.clearedAt
            ? new Date(member.clearedAt).getTime()
            : null;

          if (clearedAtTime !== null && createdAt <= clearedAtTime) {
            continue;
          }

          const replyToTime = message.replyTo
            ? new Date(message.replyTo.createdAt).getTime()
            : null;

          const payload =
            message.replyTo &&
            clearedAtTime !== null &&
            replyToTime !== null &&
            replyToTime <= clearedAtTime
              ? { ...message, replyTo: null, replyToId: null }
              : message;

          io.to(`user:${member.userId}`).emit("new_message", payload);
        }

        for (const userId of reactivatedUserIds) {
          const userRoom = `user:${userId}`;

          io.in(userRoom).socketsJoin(conversationId);
          io.to(userRoom).emit("conversations_updated", {
            conversationId,
          });
        }
      } else {
        io.to(conversationId).emit("new_message", message);
      }

      ack?.({
        success: true,
        message,
      });
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === "CONVERSATION_ACCESS_DENIED") {
          ack?.({
            success: false,
            error: "CONVERSATION_ACCESS_DENIED",
          });
          return;
        }

        if (error.message === "REPLY_MESSAGE_NOT_FOUND") {
          ack?.({
            success: false,
            error: "REPLY_MESSAGE_NOT_FOUND",
          });
          return;
        }
      }

      console.error("Socket message error:", error);

      ack?.({
        success: false,
        error: "MESSAGE_SEND_FAILED",
      });
    }
  });

  socket.on(
    "mark_messages_read",
    async (payload: unknown, ack?: SendMessageAck) => {
      const parsed = z
        .object({
          conversationId: z.string().min(1),
        })
        .safeParse(payload);

      if (!parsed.success || !socket.userId) {
        ack?.({
          success: false,
          error: "INVALID_MESSAGE_DATA",
        });
        return;
      }

      try {
        const { conversationId } = parsed.data;

        const reads = await markMessagesAsRead(socket.userId, conversationId);

        if (reads.length > 0) {
          io.to(conversationId).emit("messages_read", {
            conversationId,
            userId: socket.userId,
            messageIds: reads.map((read) => read.messageId),
            readAt: reads[0].readAt,
          });
        }

        ack?.({
          success: true,
          message: reads,
        });
      } catch (error) {
        const errorCode =
          error instanceof Error ? error.message : "MARK_MESSAGES_READ_FAILED";

        ack?.({
          success: false,
          error: errorCode,
        });
      }
    },
  );

  socket.on("disconnect", () => {
    for (const conversationId of typingConversations) {
      stopTyping(conversationId);
    }
  });
}
