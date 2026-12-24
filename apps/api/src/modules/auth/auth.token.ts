import jwt from "jsonwebtoken";
import "dotenv/config";

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined");
}

const secret: string = JWT_SECRET;

export function generateAccessToken(userId: string) {
  return jwt.sign({ sub: userId }, secret, { expiresIn: "7d" });
}