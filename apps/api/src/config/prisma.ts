import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";

const connectionString = process.env.DATABASE_URL!;

if (!connectionString) {
  throw new Error("DATABASE_URL is not defined");
}

const adapter = connectionString.includes(".neon.tech")
  ? new PrismaNeon({ connectionString })
  : new PrismaPg({ connectionString });

export const prisma = new PrismaClient({ adapter });