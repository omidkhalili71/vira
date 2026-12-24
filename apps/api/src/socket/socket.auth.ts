import type { Socket } from "socket.io";
import jwt from "jsonwebtoken";
import "dotenv/config";

const JWT_SECRET: string = (() => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not defined");
  }

  return secret;
})();

interface JwtPayload {
  sub: string;
}

export interface AuthenticatedSocket extends Socket {
  userId?: string;
}

export function authenticateSocket(
  socket: AuthenticatedSocket,
  next: (error?: Error) => void
) {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error("Authentication required"));
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string"
    ) {
      return next(new Error("Invalid token"));
    }

    socket.userId = decoded.sub;

    next();
  } catch {
    next(new Error("Invalid or expired token"));
  }
}