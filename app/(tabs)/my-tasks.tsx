import { useState } from "react";
import { View, Text, Pressable, FlatList } from "react-native";
import { Link } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Plus, ChevronRight } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/stores/authStore";

type Mode = "posted" | "applied";

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  open: { bg: "bg-green-100", text: "text-primary", label: "Terbuka" },
  full: { bg: "bg-amber-100", text: "text-warning", label: "Penuh" },
  in_progress: { bg: "bg-amber-100", text: "text-warning", label: "Berjalan" },
  completed: { bg: "bg-gray-100", text: "text-gray-500", label: "Selesai" },
  confirmed: { bg: "bg-gray-100", text: "text-gray-500", label: "Selesai" },
  cancelled: { bg: "bg-gray-100", text: "text-gray-500", label: "Dibatalkan" },
  pending: { bg: "bg-amber-100", text: "text-warning", label: "Menunggu" },
  accepted: { bg: "bg-green-100", text: "text-primary", label: "Diterima" },
  rejected: { bg: "bg-gray-100", text: "text-gray-500", label: "Ditolak" },
};

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(
    amount
  );
}

export default function MyTasksScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("posted");
  const userId = useAuthStore((s) => s.user?.id);

  const postedQuery = useQuery({
    queryKey: ["my-tasks", "posted", userId],
    queryFn: async () => {
      if (!userId) throw new Error("User belum login");
      const { data, error } = await supabase
        .from("tasks")
        .select("id, title, price, status, slots_needed, slots_filled, task_claims(count)")
        .eq("poster_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: mode === "posted" && !!userId,
  });

  const appliedQuery = useQuery({
    queryKey: ["my-applications", userId],
    queryFn: async () => {
      if (!userId) throw new Error("User belum login");
      const { data, error } = await supabase
        .from("task_claims")
        .select("id, status, tasks(id, title, price)")
        .eq("worker_id", userId)
        .order("claimed_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: mode === "applied" && !!userId,
  });

  const data = mode === "posted" ? postedQuery.data : appliedQuery.data;

  return (
    <View className="flex-1 bg-gray-100">
      <View className="bg-white shadow-sm" style={{ paddingTop: insets.top }}>
        <View className="px-4 pt-3 pb-3.5">
          <Text className="text-xl font-bold text-gray-900 mb-3">Task Saya</Text>
          <View className="flex-row bg-gray-100 rounded-[10px] p-1">
            <Pressable
              className={`flex-1 h-9 rounded-lg items-center justify-center ${
                mode === "posted" ? "bg-white shadow-sm" : ""
              }`}
              onPress={() => setMode("posted")}
            >
              <Text className={`text-sm ${mode === "posted" ? "font-bold text-gray-900" : "text-gray-400"}`}>
                Saya Posting
              </Text>
            </Pressable>
            <Pressable
              className={`flex-1 h-9 rounded-lg items-center justify-center ${
                mode === "applied" ? "bg-white shadow-sm" : ""
              }`}
              onPress={() => setMode("applied")}
            >
              <Text className={`text-sm ${mode === "applied" ? "font-bold text-gray-900" : "text-gray-400"}`}>
                Saya Apply
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        contentContainerClassName="p-4"
        renderItem={({ item }: { item: any }) => {
          const task = mode === "posted" ? item : item.tasks;
          const status = mode === "posted" ? task.status : item.status;
          const href =
            mode === "posted"
              ? ({ pathname: "/task/[id]/applicants", params: { id: task.id } } as const)
              : ({ pathname: "/task/[id]", params: { id: task.id } } as const);
          const statusStyle = STATUS_STYLE[status] ?? STATUS_STYLE.completed;
          const applicantCount = mode === "posted" ? item.task_claims?.[0]?.count ?? 0 : null;
          const priceMuted = status === "completed" || status === "confirmed" || status === "cancelled";

          return (
            <Link href={href} asChild>
              <Pressable className="bg-white rounded-xl shadow-sm p-3.5 mb-2 flex-row items-center gap-2">
                <View className="flex-1 min-w-0">
                  <Text className="font-semibold text-[15px] text-gray-900 mb-2" numberOfLines={1}>
                    {task.title}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <View className={`rounded-full px-2.5 py-0.5 ${statusStyle.bg}`}>
                      <Text className={`text-[11px] font-semibold ${statusStyle.text}`}>{statusStyle.label}</Text>
                    </View>
                    {applicantCount !== null && (
                      <Text className="text-xs text-gray-500">{applicantCount} pelamar</Text>
                    )}
                  </View>
                </View>
                <View className="flex-row items-center gap-1.5 flex-shrink-0">
                  <Text className={`font-bold text-sm ${priceMuted ? "text-gray-400" : "text-warning"}`}>
                    {formatRupiah(task.price)}
                  </Text>
                  <ChevronRight size={16} color="#9CA3AF" />
                </View>
              </Pressable>
            </Link>
          );
        }}
        ListEmptyComponent={
          <Text className="text-gray-400 text-center mt-12">Belum ada data di sini.</Text>
        }
      />

      <Link href="/task/create" asChild>
        <Pressable className="absolute bottom-6 right-5 w-14 h-14 rounded-full bg-primary items-center justify-center shadow-lg">
          <Plus size={24} color="white" />
        </Pressable>
      </Link>
    </View>
  );
}
