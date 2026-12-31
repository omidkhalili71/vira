import { prisma } from "./config/prisma.js";
import authRoutes from "./modules/auth/auth.routes.js";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";
import "dotenv/config";
import conversationRoutes from "./modules/conversations/conversations.routes.js";
import messageRoutes from "./modules/messages/messages.routes.js";
import { authenticateSocket } from "./socket/socket.auth.js";
import type { AuthenticatedSocket } from "./socket/socket.auth.js";
import { registerMessageHandlers } from "./socket/socket.handlers.js";
import userRoutes from "./modules/users/users.routes.js";
import uploadRoutes from "./modules/uploads/uploads.routes.js";
import { uploadsDir } from "./modules/uploads/uploads.service.js";
import {
  addUserConnection,
  removeUserConnection,
  getOnlineUserIds,
} from "./socket/presence.js";

const app = express();

const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

app.set("io", io);

io.use((socket, next) => {
  authenticateSocket(socket, next);
});

app.use(
  cors({
    origin: "http://localhost:5173",
  }),
);

app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/conversations/:conversationId/messages", messageRoutes);
app.use("/api/users", userRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/uploads", express.static(uploadsDir));

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    message: "Messenger API is running",
  });
});

io.on("connection", async (socket) => {
  const authSocket = socket as AuthenticatedSocket;
  const userId = authSocket.userId;

  if (!userId) {
    socket.disconnect(true);
    return;
  }
  await socket.join(`user:${userId}`);
  const isFirstConnection = addUserConnection(userId, socket.id);

  try {
    const memberships = await prisma.conversationMember.findMany({
      where: { userId },
      select: {
        conversationId: true,
      },
    });

    await Promise.all(
      memberships.map(({ conversationId }) => socket.join(conversationId)),
    );

    registerMessageHandlers(io, authSocket);
    if (isFirstConnection) {
      io.emit("user_online", { userId });
    }

    const conversationIds = memberships.map(
      (membership) => membership.conversationId,
    );

    const otherMembers = await prisma.conversationMember.findMany({
      where: {
        conversationId: {
          in: conversationIds,
        },
        userId: {
          not: userId,
        },
      },
      select: {
        userId: true,
      },
    });

    const onlineUserIds = new Set(getOnlineUserIds());

    const onlineContacts = [
      ...new Set(
        otherMembers
          .map((member) => member.userId)
          .filter((id) => onlineUserIds.has(id)),
      ),
    ];

    socket.emit("presence_snapshot", {
      userIds: onlineContacts,
    });
    socket.emit("ready");

    console.log(`User ${userId} connected to Socket.IO`);
  } catch (error) {
    console.error("Socket initialization failed:", error);
    socket.disconnect(true);
    return;
  }

  socket.on("disconnect", async () => {
    const isLastConnection = removeUserConnection(userId, socket.id);

    if (!isLastConnection) return;

    try {
      const lastSeenAt = new Date();

      await prisma.user.update({
        where: { id: userId },
        data: { lastSeenAt },
      });

      io.emit("user_offline", {
        userId,
        lastSeenAt: lastSeenAt.toISOString(),
      });

      console.log(`User ${userId} went offline`);
    } catch (error) {
      console.error("Failed to update last seen:", error);
    }
  });
});

const PORT = Number(process.env.PORT) || 4000;

app.get("/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(500).json({
      status: "error",
      database: "disconnected",
    });
  }
});

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
