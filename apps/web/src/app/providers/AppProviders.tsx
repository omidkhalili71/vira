import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthInitializer } from "../../features/auth/AuthInitializer";
import type { ReactNode } from "react";

const queryClient = new QueryClient();

interface Props {
  children: ReactNode;
}

export function AppProviders({ children }: Props) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthInitializer />
      {children}
    </QueryClientProvider>
  );
}