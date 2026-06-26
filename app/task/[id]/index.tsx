import { View, Text, Pressable, Alert, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Users, Star } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/stores/authStore";

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(
    amount
  );
}

const STATUS_LABEL: Record<string, string> = {
  open: "Terbuka",
  full: "Penuh",
  in_progress: "Berjalan",
  completed: "Selesai",
  confirmed: "Selesai",
  cancelled: "Dibatalkan",
};

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();

  const { data: task, isLoading } = useQuery({
    queryKey: ["task", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*, profiles!poster_id(full_name, rating_avg, rating_count)")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Status lamaran worker sendiri untuk task ini — dipakai buat nentuin tombol
  // di bawah (apply / nunggu konfirmasi / ditolak / chat kalau sudah diterima).
  const { data: myApplication } = useQuery({
    queryKey: ["my-application", id, userId],
    queryFn: async () => {
      if (!userId) throw new Error("User belum login");
      const { data, error } = await supabase
        .from("task_claims")
        .select("id, status")
        .eq("task_id", id)
        .eq("worker_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!userId && task?.poster_id !== userId,
  });

  const isOwnTask = !!task && task.poster_id === userId;
  const isTaskDone = task?.status === "completed" || task?.status === "confirmed";

  // Poster: berapa pelamar yang diterima — dipakai buat nentuin kapan "Tandai
  // Selesai" boleh ditekan dan ke berapa orang rating harus dikirim.
  const { data: acceptedCount } = useQuery({
    queryKey: ["task-accepted-count", id],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("task_claims")
        .select("id", { count: "exact", head: true })
        .eq("task_id", id)
        .eq("status", "accepted");
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!id && isOwnTask,
  });

  // Reviewee yang udah dirating sama user ini (poster ke worker, atau worker ke
  // poster) untuk task ini — buat nentuin tombol rating masih perlu tampil atau nggak.
  const { data: myReviewedIds } = useQuery({
    queryKey: ["task-rate-done", id, userId],
    queryFn: async () => {
      if (!userId) throw new Error("User belum login");
      const { data, error } = await supabase
        .from("reviews")
        .select("reviewee_id")
        .eq("task_id", id)
        .eq("reviewer_id", userId);
      if (error) throw error;
      return (data ?? []).map((r) => r.reviewee_id);
    },
    enabled: !!id && !!userId && isTaskDone,
  });

  const hasRatedPoster = !!task && (myReviewedIds ?? []).includes(task.poster_id);
  const allWorkersRated = (acceptedCount ?? 0) > 0 && (myReviewedIds?.length ?? 0) >= (acceptedCount ?? 0);

  const { mutate: applyToTask, isPending } = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error("User belum login");
      const { error } = await supabase
        .from("task_claims")
        .insert({ task_id: id, worker_id: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task", id] });
      queryClient.invalidateQueries({ queryKey: ["my-application", id, userId] });
      queryClient.invalidateQueries({ queryKey: ["my-applications"] });
      Alert.alert("Berhasil", "Lamaran kamu sudah dikirim. Tunggu konfirmasi dari poster.");
    },
    onError: (error: any) => Alert.alert("Gagal apply", error.message),
  });

  const { mutate: markComplete, isPending: isMarkingComplete } = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("tasks").update({ status: "completed" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task", id] });
      queryClient.invalidateQueries({ queryKey: ["my-tasks", "posted", userId] });
      router.push(`/task/${id}/rate`);
    },
    onError: (error: any) => Alert.alert("Gagal menandai selesai", error.message),
  });

  if (isLoading || !task) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <Text className="text-gray-400">Memuat...</Text>
      </View>
    );
  }

  const poster = task.profiles as { full_name: string; rating_avg: number; rating_count: number } | null;

  return (
    <View className="flex-1 bg-white">
      <ScrollView className="flex-1" contentContainerClassName="px-4 pt-5">
        <Text className="text-primary font-extrabold text-[32px] mb-2.5">{formatRupiah(task.price)}</Text>
        <Text className="text-gray-900 font-bold text-xl mb-3">{task.title}</Text>
        {task.description && (
          <Text className="text-gray-700 text-sm leading-6 mb-5">{task.description}</Text>
        )}

        <View className="h-px bg-gray-100 mb-4" />

        <View className="gap-3.5 mb-5">
          {task.category && (
            <Text className="text-xs text-gray-500 bg-gray-100 self-start rounded-full px-2.5 py-1">
              {task.category}
            </Text>
          )}
          <View className="flex-row items-center gap-2.5">
            <Users size={16} color="#374151" />
            <Text className="text-gray-700 text-sm">
              {task.slots_filled} dari {task.slots_needed} slot terisi
            </Text>
          </View>
          <View className="flex-row items-center gap-2.5">
            <View className="bg-green-100 rounded-full px-3 py-1">
              <Text className="text-primary font-semibold text-xs">
                {STATUS_LABEL[task.status] ?? task.status}
              </Text>
            </View>
          </View>
        </View>

        <View className="h-px bg-gray-100 mb-4" />

        {poster && (
          <View className="flex-row items-center gap-3 mb-6">
            <View className="w-10 h-10 rounded-full bg-green-100 items-center justify-center">
              <Text className="text-primary font-bold text-sm">{initials(poster.full_name)}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-gray-900 font-semibold text-sm mb-1">{poster.full_name}</Text>
              <View className="flex-row items-center gap-1.5">
                <Star size={12} color="#F59E0B" fill="#F59E0B" />
                <Text className="text-gray-400 text-xs">
                  {poster.rating_avg?.toFixed(1) ?? "0.0"} ({poster.rating_count ?? 0} ulasan)
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      <View className="px-4 pt-3 border-t border-gray-100 gap-2" style={{ paddingBottom: 12 + insets.bottom }}>
        {isOwnTask ? (
          <>
            <Pressable
              className="h-[52px] bg-gray-800 rounded-xl items-center justify-center"
              onPress={() => router.push(`/task/${id}/applicants`)}
            >
              <Text className="text-white font-bold text-base">Lihat Pelamar</Text>
            </Pressable>

            {!isTaskDone && (acceptedCount ?? 0) > 0 && (
              <Pressable
                className="h-[52px] bg-primary rounded-xl items-center justify-center"
                onPress={() => markComplete()}
                disabled={isMarkingComplete}
              >
                <Text className="text-white font-bold text-base">
                  {isMarkingComplete ? "Memproses..." : "Tandai Selesai"}
                </Text>
              </Pressable>
            )}

            {isTaskDone && !allWorkersRated && (
              <Pressable
                className="h-[52px] bg-primary rounded-xl items-center justify-center"
                onPress={() => router.push(`/task/${id}/rate`)}
              >
                <Text className="text-white font-bold text-base">Beri Rating ke Pelamar</Text>
              </Pressable>
            )}

            {isTaskDone && allWorkersRated && (
              <View className="h-[52px] bg-gray-100 rounded-xl items-center justify-center">
                <Text className="text-gray-500 font-bold text-base">Semua Pelamar Sudah Dirating</Text>
              </View>
            )}
          </>
        ) : myApplication?.status === "accepted" ? (
          <>
            {isTaskDone && !hasRatedPoster && (
              <Pressable
                className="h-[52px] bg-primary rounded-xl items-center justify-center"
                onPress={() => router.push(`/task/${id}/rate`)}
              >
                <Text className="text-white font-bold text-base">Beri Rating ke Poster</Text>
              </Pressable>
            )}
            <Pressable
              className={`h-[52px] rounded-xl items-center justify-center ${
                isTaskDone && !hasRatedPoster ? "bg-gray-100" : "bg-primary"
              }`}
              onPress={() => router.push(`/chat/${id}`)}
            >
              <Text
                className={`font-bold text-base ${
                  isTaskDone && !hasRatedPoster ? "text-gray-700" : "text-white"
                }`}
              >
                Chat dengan Poster
              </Text>
            </Pressable>
          </>
        ) : myApplication?.status === "pending" ? (
          <View className="h-[52px] bg-gray-100 rounded-xl items-center justify-center">
            <Text className="text-gray-500 font-bold text-base">Menunggu Konfirmasi</Text>
          </View>
        ) : myApplication?.status === "rejected" ? (
          <View className="h-[52px] bg-gray-100 rounded-xl items-center justify-center">
            <Text className="text-gray-400 font-bold text-base">Lamaran Ditolak</Text>
          </View>
        ) : (
          <Pressable
            className="h-[52px] bg-primary rounded-xl items-center justify-center"
            onPress={() => applyToTask()}
            disabled={isPending || task.status !== "open"}
          >
            <Text className="text-white font-bold text-base">
              {task.status !== "open" ? "Slot Penuh" : isPending ? "Mengirim..." : "Apply Task Ini"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
