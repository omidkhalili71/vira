import { prisma } from "../../config/prisma.js";

const messageInclude = {
  sender: {
    select: {
      id: true,
      displayName: true,
      avatarUrl: true,
    },
  },
  replyTo: {
    include: {
      sender: {
        select: {
          id: true,
          displayName: true,
        },
      },
    },
  },
  reads: {
    select: {
      userId: true,
      readAt: true,
    },
  },
};

export async function sendMessage(
  userId: string,
  conversationId: string,
  content: string,
  replyToId?: string,
  imageUrl?: string,
  audioUrl?: string,
) {
  if (!content.trim() && !imageUrl && !audioUrl) {
    throw new Error("MESSAGE_CONTENT_REQUIRED");
  }

  // بررسی عضویت کاربر در گفت‌وگو
  const membership = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new Error("CONVERSATION_ACCESS_DENIED");
  }

  // ثبت پیام و به‌روزرسانی زمان آخرین فعالیت گفت‌وگو
  return prisma.$transaction(async (tx) => {
    if (replyToId) {
      const originalMessage = await tx.message.findFirst({
        where: {
          id: replyToId,
          conversationId,
          deletedAt: null,
          ...(membership.clearedAt
            ? { createdAt: { gt: membership.clearedAt } }
            : {}),
        },
      });

      if (!originalMessage) {
        throw new Error("REPLY_MESSAGE_NOT_FOUND");
      }
    }
    const message = await tx.message.create({
      data: {
        content,
        imageUrl: imageUrl ?? null,
        audioUrl: audioUrl ?? null,
        conversationId,
        senderId: userId,
        replyToId: replyToId ?? null,
        // از ساعت سرور برنامه استفاده می‌کنیم تا با clearedAt هم‌منبع باشد.
        createdAt: new Date(),
      },
      include: messageInclude,
    });

    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    // فعال‌سازی دوباره عضویت پنهان‌شده در گفتگوی مستقیم؛ clearedAt حفظ می‌شود.
    const conversation = await tx.conversation.findUnique({
      where: { id: conversationId },
      select: { type: true },
    });

    let reactivatedUserIds: string[] = [];

    if (conversation?.type === "DIRECT") {
      const hiddenMembers = await tx.conversationMember.findMany({
        where: {
          conversationId,
          userId: { not: userId },
          hiddenAt: { not: null },
        },
        select: { userId: true },
      });

      if (hiddenMembers.length > 0) {
        reactivatedUserIds = hiddenMembers.map((member) => member.userId);

        await tx.conversationMember.updateMany({
          where: {
            conversationId,
            userId: { in: reactivatedUserIds },
            hiddenAt: { not: null },
          },
          data: {
            hiddenAt: null,
          },
        });
      }
    }

    return { message, reactivatedUserIds };
  });
}

export async function getMessages(
  userId: string,
  conversationId: string,
  limit: number,
  cursor?: string,
) {
  const membership = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new Error("CONVERSATION_ACCESS_DENIED");
  }

  const where = {
    conversationId,
    ...(membership.clearedAt
      ? {
          createdAt: {
            gt: membership.clearedAt,
          },
        }
      : {}),
  };

  if (cursor) {
    const cursorMessage = await prisma.message.findFirst({
      where: {
        id: cursor,
        ...where,
      },
      select: { id: true },
    });

    if (!cursorMessage) {
      throw new Error("INVALID_MESSAGE_CURSOR");
    }
  }

  const messages = await prisma.message.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor
      ? {
          cursor: { id: cursor },
          skip: 1,
        }
      : {}),
    include: messageInclude,
  });

  const hasMore = messages.length > limit;
  const items = messages.slice(0, limit);

  return {
    messages: items,
    nextCursor: hasMore ? items[items.length - 1].id : null,
  };
}

export async function markMessagesAsRead(
  userId: string,
  conversationId: string,
) {
  // بررسی عضویت کاربر در گفتگو
  const membership = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new Error("CONVERSATION_ACCESS_DENIED");
  }

  // پیدا کردن پیام‌هایی که کاربر هنوز نخوانده است
  const unreadMessages = await prisma.message.findMany({
    where: {
      conversationId,
      ...(membership.clearedAt
        ? { createdAt: { gt: membership.clearedAt } }
        : {}),
      senderId: {
        not: userId,
      },
      deletedAt: null,
      reads: {
        none: {
          userId,
        },
      },
    },
    select: {
      id: true,
    },
  });

  if (unreadMessages.length === 0) {
    return [];
  }

  // ثبت زمان خواندن برای تمام پیام‌های پیدا شده
  const readAt = new Date();

  await prisma.messageRead.createMany({
    data: unreadMessages.map((message) => ({
      messageId: message.id,
      userId,
      readAt,
    })),
    skipDuplicates: true,
  });

  return unreadMessages.map((message) => ({
    messageId: message.id,
    userId,
    readAt,
  }));
}

export async function editMessage(
  userId: string,
  messageId: string,
  content: string,
) {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!message) {
    throw new Error("MESSAGE_NOT_FOUND");
  }

  if (message.senderId !== userId) {
    throw new Error("MESSAGE_EDIT_FORBIDDEN");
  }

  if (message.deletedAt) {
    throw new Error("MESSAGE_ALREADY_DELETED");
  }

  const membership = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: {
        conversationId: message.conversationId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new Error("CONVERSATION_ACCESS_DENIED");
  }

  return prisma.message.update({
    where: { id: messageId },
    data: {
      content,
      editedAt: new Date(),
    },
    include: messageInclude,
  });
}

export async function deleteMessage(userId: string, messageId: string) {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!message) {
    throw new Error("MESSAGE_NOT_FOUND");
  }

  if (message.senderId !== userId) {
    throw new Error("MESSAGE_DELETE_FORBIDDEN");
  }

  if (message.deletedAt) {
    throw new Error("MESSAGE_ALREADY_DELETED");
  }

  return prisma.message.update({
    where: { id: messageId },
    data: {
      content: "",
      deletedAt: new Date(),
    },
    include: messageInclude,
  });
}
