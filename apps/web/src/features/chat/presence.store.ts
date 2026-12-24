import { create } from "zustand";

interface PresenceState {
  onlineUserIds: string[];
  lastSeen: Record<string, string>;

  setOnline: (userId: string) => void;
  setOffline: (userId: string, lastSeenAt: string) => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  onlineUserIds: [],
  lastSeen: {},

  setOnline: (userId) =>
    set((state) => ({
      onlineUserIds: state.onlineUserIds.includes(userId)
        ? state.onlineUserIds
        : [...state.onlineUserIds, userId],
    })),

  setOffline: (userId, lastSeenAt) =>
    set((state) => ({
      onlineUserIds: state.onlineUserIds.filter((id) => id !== userId),
      lastSeen: {
        ...state.lastSeen,
        [userId]: lastSeenAt,
      },
    })),
}));