import { useQuery } from '@tanstack/react-query';
import { checkApiHealth } from '@/services/api';

/** Backs the sidebar connection badge. */
export function useApiStatus() {
  return useQuery({
    queryKey: ['api-health'],
    queryFn: checkApiHealth,
    refetchInterval: 45_000,
    staleTime: 20_000,
  });
}
