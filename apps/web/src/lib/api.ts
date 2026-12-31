import axios from "axios";
import { useAuthStore } from "../features/auth/auth.store";

export const API_ORIGIN = "http://localhost:4000";

export const api = axios.create({
  baseURL: `${API_ORIGIN}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export function resolveMediaUrl(url: string | null | undefined) {
  if (!url) return null;

  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  return `${API_ORIGIN}${url}`;
}

export async function uploadImage(file: File) {
  const formData = new FormData();

  formData.append("image", file);

  const response = await api.post<{ url: string }>("/uploads/image", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data.url;
}
