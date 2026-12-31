import { api } from "../../lib/api";

export interface ConversationUser {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  lastSeenAt: string | null;
}

export interface ConversationsResponse {
  conversations: Conversation[];
}

export interface ConversationMember {
  userId: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  user: ConversationUser;
}

export interface LastMessage {
  id: string;
  content: string;
  imageUrl?: string | null;
  audioUrl?: string | null;
  createdAt: string;
  senderId: string;
}

export interface Conversation {
  id: string;
  type: "DIRECT" | "GROUP";
  title: string | null;
  createdAt: string;
  updatedAt: string;
  members: ConversationMember[];
  messages: LastMessage[];
  _count: {
    messages: number;
  };
}

export async function getConversations(token: string) {
  const response = await api.get<ConversationsResponse>(
    "/conversations",
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
}

export async function createDirectConversation(
  targetUserId: string,
  token: string
) {
  const response = await api.post<{ conversation: Conversation }>(
    "/conversations/direct",
    { targetUserId },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data.conversation;
}

export async function createGroupConversation(
  title: string,
  memberIds: string[],
  token: string
) {
  const response = await api.post<{ conversation: Conversation }>(
    "/conversations/group",
    { title, memberIds },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
    
  return response.data.conversation;
}

export async function addGroupMember(
  conversationId: string,
  userId: string,
  token: string
) {
  const response = await api.post(
    `/conversations/${conversationId}/members`,
    { userId },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data.member;
}


export async function removeGroupMember(
  conversationId: string,
  userId: string,
  token: string
) {
  const response = await api.delete(
    `/conversations/${conversationId}/members`,
    {
      data: { userId },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
}


export async function leaveGroup(
  conversationId: string,
  token: string
) {
  const response = await api.delete(
    `/conversations/${conversationId}/leave`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
}


export async function transferGroupOwnership(
  conversationId: string,
  newOwnerId: string,
  token: string
) {
  const response = await api.patch(
    `/conversations/${conversationId}/ownership`,
    { newOwnerId },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
}

export async function hideDirectConversation(
  conversationId: string,
  token: string
) {
  const response = await api.delete(
    `/conversations/${conversationId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
}