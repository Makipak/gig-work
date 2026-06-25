import type { ReactNode } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Star, User, ClipboardList, HelpCircle, LogOut, ChevronRight } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/stores/authStore";

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function MenuRow({
  icon,
  label,
  danger,
  onPress,
  showChevron = true,
  bordered = true,
}: {
  icon: ReactNode;
  label: string;
  danger?: boolean;
  onPress?: () => void;
  showChevron?: boolean;
  bordered?: boolean;
}) {
  return (
    <Pressable
      className={`flex-row items-center gap-3 px-4 py-4 ${bordered ? "border-b border-gray-50" : ""}`}
      onPress={onPress}
    >
      {icon}
      <Text className={`flex-1 font-medium text-[15px] ${danger ? "text-danger" : "text-gray-900"}`}>
        {label}
      </Text>
      {showChevron && !danger && <ChevronRight size={16} color="#9CA3AF" />}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((s) => s.user?.id);
  const signOut = useAuthStore((s) => s.signOut);

  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => {
      if (!userId) throw new Error("User belum login");
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, avatar_url, rating_avg, rating_count, is_suspended")
        .eq("id", userId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!userId,
  });

  const { data: completedCount } = useQuery({
    queryKey: ["my-completed-tasks-count", userId],
    queryFn: async () => {
      if (!userId) throw new Error("User belum login");
      // head:true + count:"exact" — Postgres yang hitung & filter (lewat inner join
      // ke tasks), client cuma terima angkanya. Sebelumnya semua row ke-fetch dulu
      // lalu difilter di JS, jadi makin lambat seiring jumlah lamaran bertambah.
      const { count, error } = await supabase
        .from("task_claims")
        .select("id, tasks!inner(status)", { count: "exact", head: true })
        .eq("worker_id", userId)
        .eq("status", "accepted")
        .in("tasks.status", ["completed", "confirmed"]);
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!userId,
  });

  return (
    <View className="flex-1 bg-gray-100" style={{ paddingTop: insets.top }}>
      <View className="h-[220px] bg-primary items-center justify-center relative">
        <View className="w-20 h-20 rounded-full bg-white shadow-md items-center justify-center mb-3">
          <Text className="text-primary font-bold text-2xl">
            {profile ? initials(profile.full_name) : "··"}
          </Text>
        </View>
        <Text className="text-white font-extrabold text-xl mb-2.5">{profile?.full_name ?? "..."}</Text>
        <View className="bg-white/20 rounded-full px-3.5 py-1.5 flex-row items-center gap-1.5">
          <Star size={14} color="white" fill="white" />
          <Text className="text-white font-bold text-sm">{profile?.rating_avg?.toFixed(1) ?? "0.0"}</Text>
        </View>
      </View>

      <View className="bg-white rounded-2xl shadow-md mx-4 -mt-6 flex-row z-10">
        <View className="flex-1 py-4 items-center">
          <Text className="font-extrabold text-[22px] text-gray-900">{completedCount ?? 0}</Text>
          <Text className="text-gray-400 text-[11px] mt-1.5">Task Selesai</Text>
        </View>
        <View className="w-px bg-gray-100 my-3" />
        <View className="flex-1 py-4 items-center">
          <Text className="font-extrabold text-[22px] text-gray-900">
            {profile?.rating_avg?.toFixed(1) ?? "0.0"}
          </Text>
          <Text className="text-gray-400 text-[11px] mt-1.5">Rating</Text>
        </View>
        <View className="w-px bg-gray-100 my-3" />
        <View className="flex-1 py-4 items-center">
          <Text className="font-extrabold text-[22px] text-gray-900">{profile?.rating_count ?? 0}</Text>
          <Text className="text-gray-400 text-[11px] mt-1.5">Ulasan</Text>
        </View>
      </View>

      {profile?.is_suspended && (
        <View className="bg-red-50 border border-danger rounded-xl p-4 mx-4 mt-4">
          <Text className="text-danger font-medium">
            Akun kamu sedang disuspend karena rating di bawah ambang batas.
          </Text>
        </View>
      )}

      <ScrollView className="flex-1 mx-4 mt-3" contentContainerClassName="pb-8">
        <View className="bg-white rounded-2xl overflow-hidden">
          <MenuRow icon={<User size={20} color="#6B7280" />} label="Edit Profil" />
          <MenuRow icon={<ClipboardList size={20} color="#6B7280" />} label="Riwayat Task" />
          <MenuRow icon={<HelpCircle size={20} color="#6B7280" />} label="Bantuan & FAQ" bordered={false} />
          <View className="h-2 bg-gray-50" />
          <MenuRow
            icon={<LogOut size={20} color="#DC2626" />}
            label="Keluar"
            danger
            showChevron={false}
            onPress={signOut}
          />
        </View>
      </ScrollView>
    </View>
  );
}
