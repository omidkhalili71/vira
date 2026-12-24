import { z } from "zod";

export const createDirectSchema = z.object({
  targetUserId: z.string().min(1),
});

export const createGroupSchema = z.object({
  title: z.string().trim().min(2).max(80),
  memberIds: z.array(z.string().min(1)).min(1).max(99),
});

export type CreateDirectInput = z.infer<typeof createDirectSchema>;
export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export const addGroupMemberSchema = z.object({
  userId: z.string().min(1),
});

export type AddGroupMemberInput = z.infer<typeof addGroupMemberSchema>;
export const removeGroupMemberSchema = z.object({
  userId: z.string().min(1),
});

export type RemoveGroupMemberInput = z.infer<
  typeof removeGroupMemberSchema
>;

export const transferOwnershipSchema = z.object({
  newOwnerId: z.string().min(1),
});

export type TransferOwnershipInput = z.infer<
  typeof transferOwnershipSchema
>;
