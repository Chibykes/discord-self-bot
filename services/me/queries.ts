import { useQuery } from "@tanstack/react-query";
import { getMe } from "@/services/me";
import queryKeys from "@/services/query-keys";

export function meQuery() {
  return {
    queryKey: queryKeys.me,
    queryFn: getMe,
  };
}

export function useMe() {
  return useQuery(meQuery());
}
