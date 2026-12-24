import { useEffect } from "react";
import { useAuthStore } from "./auth.store";
import { connectSocket } from "../../lib/socket";

export function AuthInitializer() {
  const accessToken = useAuthStore((state) => state.accessToken);

  useEffect(() => {
  if (!accessToken) return;

  const socket = connectSocket(accessToken);

  socket.on("connect", () => {
    console.log("Socket connected:", socket.id);
  });

  socket.on("disconnect", (reason) => {
    console.log("Socket disconnected:", reason);
  });

  socket.on("connect_error", (error) => {
    console.error("Socket connection error:", error.message);
  });

  return () => {
    socket.disconnect();
  };
}, [accessToken]);

  return null;
}