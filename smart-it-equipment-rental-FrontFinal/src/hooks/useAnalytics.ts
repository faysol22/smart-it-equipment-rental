/**
 * @file useAnalytics.ts
 * @description React Query hook to fetch analytics data.
 */

import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/apiClient';
import { AnalyticsPayload } from '@/types/analytics';

/**
 * Hook to fetch analytics statistics.
 * staleTime is set to 5 minutes as BI data doesn't change in real-time.
 */
export const useAnalytics = () => {
  return useQuery<AnalyticsPayload>({
    queryKey: ['analytics-stats'],
    queryFn: async () => {
      const { data } = await apiClient.get<AnalyticsPayload>('/analytics/stats/');
      return data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
