import { fetchUnreadCounts } from "@/lib/chat";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";

// Jumlah mesej belum baca, dikemas kini melalui Realtime
export function useUnreadCount(userId?: string) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!userId) return;

    let active = true;

    const refresh = async () => {
      try {
        const counts = await fetchUnreadCounts(userId);

        if (active) {
          setCount(
            Object.values(counts).reduce((total, value) => total + value, 0),
          );
        }
      } catch (error) {
        console.warn("Gagal mengemas kini unread count:", error);
      }
    };

    void refresh();

    const channel = supabase
      .channel(`unread-badge-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
        },
        () => {
          void refresh();
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  return userId ? count : 0;
}
