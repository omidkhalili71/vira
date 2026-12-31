import { prisma } from "../../config/prisma.js";
import type {
  CreateDirectInput,
  CreateGroupInput,
} from "./conversations.validation.js";

export async function createDirectConversation(
  userId: string,
  input: CreateDirectInput,
) {
  const { targetUserId } = input;

  if (userId === targetUserId) {
    throw new Error("CANNOT_CHAT_WITH_SELF");
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!targetUser) {
    throw new Error("TARGET_USER_NOT_FOUND");
  }

  const directKey = [userId, targetUserId].sort().join("_");

  const existing = await prisma.conversation.findUnique({
    where: { directKey },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  });

  if (existing) {
    // فقط عضویت درخواست‌دهنده دوباره فعال می‌شود. clearedAt تغییر نمی‌کند.
    await prisma.conversationMember.updateMany({
      where: {
        conversationId: existing.id,
        userId,
      },
      data: {
        hiddenAt: null,
      },
    });

    return getDirectConversationForUser(directKey, userId);
  }

  try {
    const conversation = await prisma.conversation.create({
      data: {
        type: "DIRECT",
        directKey,
        createdById: userId,
        members: {
          create: [
            { userId, role: "OWNER" },
            { userId: targetUserId, role: "MEMBER" },
          ],
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    return {
      ...conversation,
      messages: [],
      _count: { messages: 0 },
    };
  } catch (error) {
    // ممکن است دو درخواست هم‌زمان برای همین گفتگو برسند.
    // Unique constraint اجازه ساخت گفتگوی تکراری را نمی‌دهد.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const conversation = await prisma.conversation.findUnique({
        where: { directKey },
        select: { id: true },
      });

      if (conversation) {
        await prisma.conversationMember.updateMany({
          where: {
            conversationId: conversation.id,
            userId,
          },
          data: {
            hiddenAt: null,
          },
        });

        return getDirectConversationForUser(directKey, userId);
      }
    }

    throw error;
  }
}

// گفتگوی مستقیم را با آخرین پیام و شمارش نخوانده‌های قابل مشاهده برای کاربر برمی‌گرداند.
async function getDirectConversationForUser(directKey: string, userId: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { directKey },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  });

  if (!conversation) {
    throw new Error("DIRECT_CONVERSATION_NOT_FOUND");
  }

  const membership = conversation.members.find(
    (member) => member.userId === userId,
  );
  const clearedAt = membership?.clearedAt ?? null;

  const visibleWhere = {
    conversationId: conversation.id,
    ...(clearedAt ? { createdAt: { gt: clearedAt } } : {}),
  };

  const [messages, unreadCount] = await Promise.all([
    prisma.message.findMany({
      where: visibleWhere,
      take: 1,
      orderBy: {
        createdAt: "desc",
      },
    }),
    prisma.message.count({
      where: {
        ...visibleWhere,
        senderId: { not: userId },
        deletedAt: null,
        reads: {
          none: { userId },
        },
      },
    }),
  ]);

  return {
    ...conversation,
    messages,
    _count: { messages: unreadCount },
  };
}

export async function createGroupConversation(
  userId: string,
  input: CreateGroupInput,
) {
  const memberIds = [...new Set(input.memberIds)].filter((id) => id !== userId);

  if (memberIds.length === 0) {
    throw new Error("GROUP_NEEDS_OTHER_MEMBERS");
  }

  const users = await prisma.user.findMany({
    where: {
      id: { in: memberIds },
    },
    select: { id: true },
  });

  if (users.length !== memberIds.length) {
    throw new Error("SOME_MEMBERS_NOT_FOUND");
  }

  return prisma.conversation.create({
    data: {
      type: "GROUP",
      title: input.title,
      createdById: userId,
      members: {
        create: [
          { userId, role: "OWNER" },
          ...memberIds.map((id) => ({
            userId: id,
            role: "MEMBER" as const,
          })),
        ],
      },
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  });
}

export async function getUserConversations(userId: string) {
  const conversations = await prisma.conversation.findMany({
    where: {
      members: {
        some: { userId, hiddenAt: null },
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              avatarUrl: true,
              lastSeenAt: true,
            },
          },
        },
      },
    },
  });

  return Promise.all(
    conversations.map(async (conversation) => {
      const membership = conversation.members.find(
        (member) => member.userId === userId,
      );
      const clearedAt = membership?.clearedAt ?? null;

      const visibleWhere = {
        conversationId: conversation.id,
        ...(clearedAt ? { createdAt: { gt: clearedAt } } : {}),
      };

      const [messages, unreadCount] = await Promise.all([
        prisma.message.findMany({
          where: visibleWhere,
          take: 1,
          orderBy: {
            createdAt: "desc",
          },
        }),
        prisma.message.count({
          where: {
            ...visibleWhere,
            senderId: { not: userId },
            deletedAt: null,
            reads: {
              none: { userId },
            },
          },
        }),
      ]);

      return {
        ...conversation,
        messages,
        _count: { messages: unreadCount },
      };
    }),
  );
}

export async function addGroupMember(
  userId: string,
  conversationId: string,
  newMemberId: string,
) {
  // 1. بررسی وجود گروه
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { members: true },
  });

  if (!conversation) {
    throw new Error("CONVERSATION_NOT_FOUND");
  }

  if (conversation.type !== "GROUP") {
    throw new Error("NOT_A_GROUP");
  }

  // 2. بررسی دسترسی درخواست‌دهنده
  const requester = conversation.members.find(
    (member) => member.userId === userId,
  );

  if (!requester || !["OWNER", "ADMIN"].includes(requester.role)) {
    throw new Error("GROUP_PERMISSION_DENIED");
  }

  // 3. بررسی اینکه کاربر جدید وجود داشته باشد
  const newUser = await prisma.user.findUnique({
    where: { id: newMemberId },
    select: { id: true },
  });

  if (!newUser) {
    throw new Error("USER_NOT_FOUND");
  }

  // 4. جلوگیری از افزودن عضو تکراری
  const existingMember = conversation.members.some(
    (member) => member.userId === newMemberId,
  );

  if (existingMember) {
    throw new Error("USER_ALREADY_MEMBER");
  }

  // 5. افزودن عضو
  return prisma.conversationMember.create({
    data: {
      conversationId,
      userId: newMemberId,
      role: "MEMBER",
    },
    include: {
      user: {
        select: {
          id: true,
          displayName: true,
          avatarUrl: true,
          lastSeenAt: true,
        },
      },
    },
  });
}

export async function removeGroupMember(
  requesterId: string,
  conversationId: string,
  targetUserId: string,
) {
  return prisma.$transaction(async (tx) => {
    const conversation = await tx.conversation.findUnique({
      where: { id: conversationId },
      include: { members: true },
    });

    if (!conversation) {
      throw new Error("CONVERSATION_NOT_FOUND");
    }

    if (conversation.type !== "GROUP") {
      throw new Error("NOT_A_GROUP");
    }

    const requester = conversation.members.find(
      (member) => member.userId === requesterId,
    );

    const target = conversation.members.find(
      (member) => member.userId === targetUserId,
    );

    if (!requester) {
      throw new Error("GROUP_PERMISSION_DENIED");
    }

    if (!target) {
      throw new Error("USER_NOT_MEMBER");
    }

    if (target.role === "OWNER") {
      throw new Error("CANNOT_REMOVE_OWNER");
    }

    const isOwner = requester.role === "OWNER";
    const isAdmin = requester.role === "ADMIN";

    if (!isOwner && !isAdmin) {
      throw new Error("GROUP_PERMISSION_DENIED");
    }

    if (isAdmin && target.role !== "MEMBER") {
      throw new Error("GROUP_PERMISSION_DENIED");
    }

    await tx.conversationMember.delete({
      where: {
        conversationId_userId: {
          conversationId,
          userId: targetUserId,
        },
      },
    });

    return {
      success: true,
      removedUserId: targetUserId,
      conversationId,
    };
  });
}

export async function leaveGroup(userId: string, conversationId: string) {
  return prisma.$transaction(async (tx) => {
    const conversation = await tx.conversation.findUnique({
      where: { id: conversationId },
      include: { members: true },
    });

    if (!conversation) {
      throw new Error("CONVERSATION_NOT_FOUND");
    }

    if (conversation.type !== "GROUP") {
      throw new Error("NOT_A_GROUP");
    }

    const member = conversation.members.find((item) => item.userId === userId);

    if (!member) {
      throw new Error("USER_NOT_MEMBER");
    }

    if (member.role === "OWNER") {
      throw new Error("OWNER_CANNOT_LEAVE");
    }

    await tx.conversationMember.delete({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
    });

    return {
      success: true,
      conversationId,
      userId,
    };
  });
}

export async function transferGroupOwnership(
  requesterId: string,
  conversationId: string,
  newOwnerId: string,
) {
  return prisma.$transaction(async (tx) => {
    const conversation = await tx.conversation.findUnique({
      where: { id: conversationId },
      include: { members: true },
    });

    if (!conversation) {
      throw new Error("CONVERSATION_NOT_FOUND");
    }

    if (conversation.type !== "GROUP") {
      throw new Error("NOT_A_GROUP");
    }

    const currentOwner = conversation.members.find(
      (member) => member.userId === requesterId,
    );

    if (currentOwner?.role !== "OWNER") {
      throw new Error("OWNER_PERMISSION_REQUIRED");
    }

    const newOwner = conversation.members.find(
      (member) => member.userId === newOwnerId,
    );

    if (!newOwner) {
      throw new Error("USER_NOT_MEMBER");
    }

    if (newOwnerId === requesterId) {
      throw new Error("ALREADY_OWNER");
    }

    await tx.conversationMember.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId: requesterId,
        },
      },
      data: {
        role: "MEMBER",
      },
    });

    await tx.conversationMember.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId: newOwnerId,
        },
      },
      data: {
        role: "OWNER",
      },
    });

    return {
      success: true,
      conversationId,
      previousOwnerId: requesterId,
      newOwnerId,
    };
  });
}

export async function hideDirectConversation(
  userId: string,
  conversationId: string,
) {
  const member = await prisma.conversationMember.findFirst({
    where: {
      conversationId,
      userId,
      conversation: {
        type: "DIRECT",
      },
    },
    select: {
      conversationId: true,
    },
  });

  if (!member) {
    throw new Error("DIRECT_CONVERSATION_NOT_FOUND");
  }

  return prisma.conversationMember.update({
    where: {
      conversationId_userId: {
        conversationId,
        userId,
      },
    },
    data: {
      hiddenAt: new Date(),
      clearedAt: new Date(),
    },
  });
}
