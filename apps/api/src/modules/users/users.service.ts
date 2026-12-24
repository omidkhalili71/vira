import { prisma } from "../../config/prisma.js";

export async function searchUsers(userId: string, search: string) {
  return prisma.user.findMany({
    where: {
      id: { not: userId },
      OR: [
        {
          displayName: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          email: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          phone: {
            contains: search,
          },
        },
      ],
    },
    select: {
      id: true,
      displayName: true,
      email: true,
      phone: true,
      avatarUrl: true,
    },
    take: 20,
    orderBy: {
      displayName: "asc",
    },
  });
}