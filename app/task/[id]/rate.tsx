import { useState } from "react";
import { View, Text, Pressable, TextInput, Alert, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Star } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/stores/authStore";

type Candidate = { id: string; full_name: string };

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function RateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();

  const [index, setIndex] = useState(0);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  const { data: task, isLoading: isTaskLoading } = useQuery({
    queryKey: ["task-rate-info", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("id, title, poster_id")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Siapa yang perlu dirating oleh user yang lagi buka layar ini:
  // - poster -> semua worker yang diterima (status accepted) di task ini
  // - worker -> poster-nya saja
  const { data: candidates, isLoading: isCandidatesLoading } = useQuery({
    queryKey: ["task-rate-candidates", id, userId, task?.poster_id],
    queryFn: async (): Promise<Candidate[]> => {
      if (!task) return [];

      if (task.poster_id === userId) {
        const { data, error } = await supabase
          .from("task_claims")
          .select("worker_id, profiles!task_claims_worker_id_fkey(id, full_name)")
          .eq("task_id", id)
          .eq("status", "accepted");
        if (error) throw error;
        return (data ?? []).map((c: any) => ({ id: c.worker_id, full_name: c.profiles.full_name }));
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("id", task.poster_id)
        .single();
      if (error) throw error;
      return data ? [data] : [];
    },
    enabled: !!task && !!userId,
  });

  // Lawan yang udah pernah dirating sama user ini buat task ini — dikecualikan
  // dari antrian biar nggak kena unique constraint (task_id, reviewer_id, reviewee_id).
  const { data: alreadyRatedIds } = useQuery({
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
    enabled: !!userId,
  });

  const pending = (candidates ?? []).filter((c) => !(alreadyRatedIds ?? []).includes(c.id));
  const current = pending[index];

  const { mutate: submitRating, isPending: isSubmitting } = useMutation({
    mutationFn: async () => {
      if (!current || !userId) throw new Error("Tidak ada yang perlu dirating");
      const { error } = await supabase.from("reviews").insert({
        task_id: id,
        reviewer_id: userId,
        reviewee_id: current.id,
        rating,
        comment: comment.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-rate-done", id, userId] });
      queryClient.invalidateQueries({ queryKey: ["profile", current?.id] });
      queryClient.invalidateQueries({ queryKey: ["task", id] });

      setRating(0);
      setComment("");

      if (index + 1 < pending.length) {
        setIndex((i) => i + 1);
      } else {
        Alert.alert("Terima kasih", "Rating kamu sudah terkirim.");
        router.back();
      }
    },
    onError: (error: any) => Alert.alert("Gagal mengirim rating", error.message),
  });

  if (isTaskLoading || isCandidatesLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <Text className="text-gray-400">Memuat...</Text>
      </View>
    );
  }

  if (!current) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-gray-400 text-center">
          Tidak ada yang perlu dirating untuk task ini.
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white">
      <ScrollView className="flex-1" contentContainerClassName="px-6 pt-8">
        {pending.length > 1 && (
          <Text className="text-gray-400 text-xs font-medium text-center mb-5">
            Rating {index + 1} dari {pending.length}
          </Text>
        )}

        <View className="items-center mb-8">
          <View className="w-20 h-20 rounded-full bg-green-100 items-center justify-center mb-3">
            <Text className="text-primary font-bold text-2xl">{initials(current.full_name)}</Text>
          </View>
          <Text className="text-gray-900 font-bold text-lg">{current.full_name}</Text>
          {task && (
            <Text className="text-gray-400 text-sm mt-1 text-center" numberOfLines={1}>
              {task.title}
            </Text>
          )}
        </View>

        <Text className="text-gray-700 font-semibold text-center mb-3">
          Gimana pengalaman kerja sama kali ini?
        </Text>
        <View className="flex-row justify-center gap-2 mb-8">
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setRating(n)} hitSlop={8}>
              <Star size={36} color="#F59E0B" fill={n <= rating ? "#F59E0B" : "none"} strokeWidth={n <= rating ? 0 : 1.5} />
            </Pressable>
          ))}
        </View>

        <Text className="text-sm font-semibold text-gray-700 mb-2">Komentar (opsional)</Text>
        <TextInput
          className="border-[1.5px] border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 h-[90px]"
          placeholder="Ceritakan pengalaman kerja sama kamu..."
          placeholderTextColor="#D1D5DB"
          multiline
          textAlignVertical="top"
          value={comment}
          onChangeText={setComment}
        />
      </ScrollView>

      <View className="px-6 pt-3 border-t border-gray-100" style={{ paddingBottom: 12 + insets.bottom }}>
        <Pressable
          className="h-[52px] bg-primary rounded-xl items-center justify-center"
          onPress={() => submitRating()}
          disabled={isSubmitting || rating === 0}
          style={{ opacity: rating === 0 ? 0.5 : 1 }}
        >
          <Text className="text-white font-bold text-base">
            {isSubmitting ? "Mengirim..." : index + 1 < pending.length ? "Kirim & Lanjut" : "Kirim Rating"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
