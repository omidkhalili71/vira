import { api } from "../../lib/api";

export interface AuthUser {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface RegisterInput {
  displayName: string;
  email?: string;
  phone?: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export async function loginUser(data: LoginInput) {
  const response = await api.post<AuthResponse>(
    "/auth/login",
    data
  );

  return response.data;
}

export async function registerUser(data: RegisterInput) {
  const response = await api.post<{ user: AuthUser }>(
    "/auth/register",
    data
  );

  return response.data;
}

export async function getCurrentUser(token: string) {
  const response = await api.get<AuthUser>("/auth/me", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return response.data;
}

export interface UpdateProfileInput {
  displayName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

export async function updateProfile(data: UpdateProfileInput) {
  const response = await api.patch<{ user: AuthUser }>(
    "/auth/me",
    data
  );

  return response.data.user;
}