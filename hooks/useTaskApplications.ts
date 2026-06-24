import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export function useTaskApplications(taskId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["applications", taskId],
    queryFn: async () => {
      // PENTING: task_claims punya 2 foreign key ke profiles (worker_id & poster_id),
      // jadi embedding-nya WAJIB pakai nama constraint eksplisit (profiles!task_claims_worker_id_fkey)
      // — kalau cuma ditulis profiles(...) PostgREST bakal error "more than one relationship found".
      const { data, error } = await supabase
        .from("task_claims")
        .select(
          "id, status, claimed_at, profiles!task_claims_worker_id_fkey(id, full_name, avatar_url, rating_avg, rating_count)"
        )
        .eq("task_id", taskId)
        .order("claimed_at", { ascending: true });

      if (error) throw error;
      return data;
    },
    enabled: !!taskId,
  });

  // Realtime cuma berfungsi sebagai "trigger" buat invalidate cache di atas —
  // bukan penyimpan state sendiri. Lihat penjelasan pattern ini di README.
  useEffect(() => {
    if (!taskId) return;

    const channel = supabase
      .channel(`applications-${taskId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "task_claims", filter: `task_id=eq.${taskId}` },
        () => queryClient.invalidateQueries({ queryKey: ["applications", taskId] })
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [taskId, queryClient]);

  return query;
}

export function useRespondToApplication(taskId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      applicationId,
      status,
    }: {
      applicationId: string;
      status: "accepted" | "rejected";
    }) => {
      const { error } = await supabase
        .from("task_claims")
        .update({ status })
        .eq("id", applicationId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications", taskId] });
    },
  });
}
