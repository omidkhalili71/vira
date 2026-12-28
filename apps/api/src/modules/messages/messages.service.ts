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
) {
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
      const originalMessage = await prisma.message.findFirst({
        where: {
          id: replyToId,
          conversationId,
          deletedAt: null,
        },
      });

      if (!originalMessage) {
        throw new Error("REPLY_MESSAGE_NOT_FOUND");
      }
    }
    const message = await tx.message.create({
      data: {
        content,
        conversationId,
        senderId: userId,
        replyToId: replyToId ?? null,
      },
      include: messageInclude,
    });

    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    return message;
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
