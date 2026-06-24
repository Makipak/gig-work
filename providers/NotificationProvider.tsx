import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/stores/authStore";
import { useQueryClient } from "@tanstack/react-query";

type NotificationContextValue = {
  unreadCount: number;
  clearUnread: () => void;
};

const NotificationContext = createContext<NotificationContextValue>({
  unreadCount: 0,
  clearUnread: () => {},
});

export function NotificationProvider({ children }: { children: ReactNode }) {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!userId) return;

    // SATU channel per user, listen ke beberapa tabel sekaligus.
    // Jangan bikin channel terpisah per fitur — boros koneksi WebSocket.
    const channel = supabase
      .channel(`user-notifications-${userId}`)
      // Worker: status application berubah (accepted/rejected)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "task_claims",
          filter: `worker_id=eq.${userId}`,
        },
        (payload) => {
          if (["accepted", "rejected"].includes(payload.new.status as string)) {
            setUnreadCount((c) => c + 1);
            queryClient.invalidateQueries({ queryKey: ["my-applications"] });
          }
        }
      )
      // Poster: ada applicant baru masuk ke salah satu task miliknya
      // NOTE: filter ini butuh kolom poster_id di task_claims (denormalized,
      // lihat trigger set_poster_id_on_claim di supabase/schema.sql)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "task_claims",
          filter: `poster_id=eq.${userId}`,
        },
        () => {
          setUnreadCount((c) => c + 1);
          queryClient.invalidateQueries({ queryKey: ["applications"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  return (
    <NotificationContext.Provider
      value={{ unreadCount, clearUnread: () => setUnreadCount(0) }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
