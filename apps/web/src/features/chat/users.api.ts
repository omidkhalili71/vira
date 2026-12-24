import { api } from "../../lib/api";

export interface SearchUser {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
}

interface SearchUsersResponse {
  users: SearchUser[];
}

export async function searchUsers(search: string, token: string) {
  const response = await api.get<SearchUsersResponse>(
    "/users/search",
    {
      params: { search },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data.users;
}