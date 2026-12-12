import { fetchUnreadCounts } from "@/lib/chat";
import { supabase } from "@/lib/supabase";
import { useCallback, useEffect, useState } from "react";

// Jumlah mesej belum baca, dikemas kini melalui Realtime
export function useUnreadCount(userId?: string) {
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    if (!userId) {
      setCount(0);
      return;
    }
    try {
      const counts = await fetchUnreadCounts(userId);
      setCount(Object.values(counts).reduce((a, b) => a + b, 0));
    } catch {
      // Lencana tak kritikal: abaikan ralat
    }
  }, [userId]);

  useEffect(() => {
    refresh();
    if (!userId) return;
    const channel = supabase
      .channel("unread-badge")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        () => refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  return count;
}
