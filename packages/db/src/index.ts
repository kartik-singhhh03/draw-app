import { PrismaClient } from "@prisma/client";

// Share a single Prisma client instance across consumers
export const prismaClient = new PrismaClient();
export const PrismaClientInstance = prismaClient;

