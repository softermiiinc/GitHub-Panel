"use client";

import { useState, useEffect, useRef, useCallback } from "react";

export function usePolling<T>(
  fetchFn: () => Promise<T>,
  intervalMs: number = 30000
): {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  lastUpdated: Date | null;
  refresh: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isFirstLoad = useRef(true);

  const doFetch = useCallback(async () => {
    if (isFirstLoad.current) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    try {
      const result = await fetchFn();
      setData(result);
      setLastUpdated(new Date());
    } catch {
      // silent
    } finally {
      setLoading(false);
      setRefreshing(false);
      isFirstLoad.current = false;
    }
  }, [fetchFn]);

  useEffect(() => {
    doFetch();

    // Check if polling is enabled
    const enabled = typeof window !== "undefined" && localStorage.getItem("polling_enabled") === "true";
    if (enabled) {
      intervalRef.current = setInterval(doFetch, intervalMs);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [doFetch, intervalMs]);

  return { data, loading, refreshing, lastUpdated, refresh: doFetch };
}
