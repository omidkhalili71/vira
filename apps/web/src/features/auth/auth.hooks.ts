import { useMutation } from "@tanstack/react-query";
import { loginUser, registerUser, updateProfile } from "./auth.api";
import { useAuthStore } from "./auth.store";
import { connectSocket, disconnectSocket } from "../../lib/socket";

export function useLogin() {
  const setAuth = useAuthStore((state) => state.setAuth);

  return useMutation({
    mutationFn: loginUser,

    onSuccess: (data) => {
      setAuth(data.accessToken, data.user);
      connectSocket(data.accessToken);
    },
  });
}

export function useLogout() {
  const logout = useAuthStore((state) => state.logout);

  return () => {
    disconnectSocket();
    logout();
  };
}

export function useUpdateProfile() {
  const setUser = useAuthStore((state) => state.setUser);

  return useMutation({
    mutationFn: updateProfile,

    onSuccess: (updatedUser) => {
      setUser(updatedUser);
    },
  });
}
export function useRegister() {
  return useMutation({
    mutationFn: registerUser,
  });
}