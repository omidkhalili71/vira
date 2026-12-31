import { z } from "zod";

export const sendMessageSchema = z
  .object({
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

export const getMessagesSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type GetMessagesInput = z.infer<typeof getMessagesSchema>;
export const editMessageSchema = z.object({
  content: z.string().trim().min(1).max(5000),
});
