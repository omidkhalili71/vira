import { api } from "../../lib/api";

export interface Message {
  id: string;
  content: string;
  imageUrl: string | null;
  audioUrl: string | null;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  conversationId: string;
  senderId: string;
  replyToId: string | null;
  sender: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
  };
  replyTo: {
    id: string;
    content: string;
    imageUrl?: string | null;
    audioUrl?: string | null;
    sender: {
      id: string;
      displayName: string;
    };
  } | null;
  reads: {
    userId: string;
    readAt: string;
  }[];
}

export interface MessagesResponse {
  messages: Message[];
  nextCursor: string | null;
}

export async function getMessages(conversationId: string, token: string) {
  const response = await api.get<MessagesResponse>(
    `/conversations/${conversationId}/messages`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  return response.data;
}
