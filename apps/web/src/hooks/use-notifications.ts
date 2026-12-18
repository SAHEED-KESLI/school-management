import { useQuery } from "@tanstack/react-query";
import { mockApi } from "@/lib/mock";

/** Shared unread-count + notifications query used by top bars and /notifications. */
export function useNotificationsQuery() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => mockApi.getNotifications(),
    staleTime: 10_000,
  });
}
