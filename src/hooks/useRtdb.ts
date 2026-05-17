import { useEffect, useState } from "react";
import { subscribe, firebaseReady } from "@/lib/firebase";

export function useRtdb<T = unknown>(path: string, fallback: T | null = null) {
  const [data, setData] = useState<T | null>(fallback);
  const [loading, setLoading] = useState(firebaseReady);

  useEffect(() => {
    if (!firebaseReady) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribe<T>(path, (val) => {
      setData(val);
      setLoading(false);
    });
    return unsub;
  }, [path]);

  return { data, loading, ready: firebaseReady };
}
