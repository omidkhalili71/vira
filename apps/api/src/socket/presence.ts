const onlineUsers = new Map<string, Set<string>>();

export function addUserConnection(
  userId: string,
  socketId: string
): boolean {
  const connections = onlineUsers.get(userId) ?? new Set<string>();

  const isFirstConnection = connections.size === 0;

  connections.add(socketId);
  onlineUsers.set(userId, connections);

  return isFirstConnection;
}

export function removeUserConnection(
  userId: string,
  socketId: string
): boolean {
  const connections = onlineUsers.get(userId);

  if (!connections) return false;

  connections.delete(socketId);

  if (connections.size === 0) {
    onlineUsers.delete(userId);
    return true;
  }

  return false;
}

export function isUserOnline(userId: string): boolean {
  return onlineUsers.has(userId);
}

export function getOnlineUserIds(): string[] {
  return Array.from(onlineUsers.keys());
}