import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { clearSession } from "@/lib/api";

// Drops cached data and the session, then goes to the login page.
export function useSignOut(): () => Promise<void> {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearSession();
    void navigate({ to: "/auth", search: { mode: "login" }, replace: true });
  };
}
