import { z } from "zod";

export const searchUsersSchema = z.object({
  search: z.string().trim().min(2).max(50),
});

export type SearchUsersInput = z.infer<typeof searchUsersSchema>;