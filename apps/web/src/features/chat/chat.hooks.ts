import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addGroupMember,
  createDirectConversation,
  createGroupConversation,
  getConversations,
  hideDirectConversation,
  leaveGroup,
  removeGroupMember,
  transferGroupOwnership,
  type ConversationsResponse,
} from "./chat.api";
import { useAuthStore } from "../auth/auth.store";
import { getMessages } from "./messages.api";
import { searchUsers } from "./users.api";

export function useConversations() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ["conversations"],
    queryFn: () => getConversations(accessToken!),
    enabled: !!accessToken,
  });
}

export function useMessages(conversationId: string | null) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ["messages", conversationId],
    queryFn: () => getMessages(conversationId!, accessToken!),
    enabled: !!conversationId && !!accessToken,
  });
}

export function useSearchUsers(search: string) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ["users", "search", search],
    queryFn: () => searchUsers(search, accessToken!),
    enabled: search.trim().length >= 2 && !!accessToken,
    staleTime: 30_000,
  });
}

export function useCreateDirectConversation() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (targetUserId: string) =>
      createDirectConversation(targetUserId, accessToken!),

    onSuccess: (conversation) => {
      queryClient.setQueryData<ConversationsResponse>(
        ["conversations"],
        (oldData) => {
          if (!oldData) return oldData;

          const exists = oldData.conversations.some(
            (item) => item.id === conversation.id,
          );

          if (exists) return oldData;

          return {
            ...oldData,
            conversations: [conversation, ...oldData.conversations],
          };
        },
      );

      queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });

      // پیام‌های قدیمی کش‌شده نباید پس از بازگشایی گفتگو نمایش داده شوند.
      queryClient.removeQueries({
        queryKey: ["messages", conversation.id],
      });
    },
  });
}

export function useCreateGroupConversation() {
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.accessToken);

  return useMutation({
    mutationFn: ({
      title,
      memberIds,
    }: {
      title: string;
      memberIds: string[];
    }) => createGroupConversation(title, memberIds, token!),

    onSuccess: (conversation) => {
      queryClient.setQueryData<ConversationsResponse>(
        ["conversations"],
        (oldData) => {
          if (!oldData) return oldData;

          const exists = oldData.conversations.some(
            (item) => item.id === conversation.id,
          );

          if (exists) return oldData;

          return {
            ...oldData,
            conversations: [conversation, ...oldData.conversations],
          };
        },
      );

      queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });
    },
  });
}

export function useAddGroupMember() {
  const token = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
      userId,
    }: {
      conversationId: string;
      userId: string;
    }) => {
      if (!token) {
        throw new Error("Authentication required");
      }

      return addGroupMember(conversationId, userId, token);
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });
    },
  });
}


export function useRemoveGroupMember() {
  const token = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
      userId,
    }: {
      conversationId: string;
      userId: string;
    }) => {
      if (!token) {
        throw new Error("Authentication required");
      }

      return removeGroupMember(conversationId, userId, token);
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });
    },
  });
}


export function useLeaveGroup() {
  const token = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) => {
      if (!token) {
        throw new Error("Authentication required");
      }

      return leaveGroup(conversationId, token);
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });
    },
  });
}

export function useTransferGroupOwnership() {
  const token = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
      newOwnerId,
    }: {
      conversationId: string;
      newOwnerId: string;
    }) => {
      if (!token) {
        throw new Error("Authentication required");
      }

      return transferGroupOwnership(
        conversationId,
        newOwnerId,
        token
      );
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });
    },
  });
}

export function useHideDirectConversation() {
  const token = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) => {
      if (!token) {
        throw new Error("Authentication required");
      }

      return hideDirectConversation(conversationId, token);
    },

    onSuccess: (_, conversationId) => {
      queryClient.setQueryData<ConversationsResponse>(
        ["conversations"],
        (oldData) => {
          if (!oldData) return oldData;

          return {
            ...oldData,
            conversations: oldData.conversations.filter(
              (conversation) => conversation.id !== conversationId,
            ),
          };
        },
      );

      queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });

      queryClient.removeQueries({
        queryKey: ["messages", conversationId],
      });
    },
  });
}