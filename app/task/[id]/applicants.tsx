import { View, Text, FlatList, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTaskApplications, useRespondToApplication } from "@/hooks/useTaskApplications";
import { ApplicantCard } from "@/components/ApplicantCard";
import { supabase } from "@/lib/supabase";

export default function ApplicantsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { data: applications, isLoading } = useTaskApplications(id);
  const { mutate: respond, isPending } = useRespondToApplication(id);

  const { data: task } = useQuery({
    queryKey: ["task-summary", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("title, slots_filled, slots_needed")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator color="#16A34A" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-100">
      <View className="bg-white shadow-sm px-4 pt-3 pb-3.5">
        {task && (
          <>
            <Text className="text-gray-400 text-xs mb-2" numberOfLines={1}>
              {task.title}
            </Text>
            <View className="self-start bg-green-100 rounded-full px-3.5 py-1.5">
              <Text className="text-primary font-semibold text-xs">
                {task.slots_filled} dari {task.slots_needed} slot terisi
              </Text>
            </View>
          </>
        )}
      </View>

      <FlatList
        data={applications}
        keyExtractor={(item) => item.id}
        contentContainerClassName="p-4"
        contentContainerStyle={{ paddingBottom: 16 + insets.bottom }}
        renderItem={({ item }: { item: any }) => (
          <ApplicantCard
            fullName={item.profiles.full_name}
            ratingAvg={item.profiles.rating_avg}
            ratingCount={item.profiles.rating_count}
            claimedAt={item.claimed_at}
            status={item.status}
            isResponding={isPending}
            onAccept={() => respond({ applicationId: item.id, status: "accepted" })}
            onReject={() => respond({ applicationId: item.id, status: "rejected" })}
            onChat={() => router.push(`/chat/${id}`)}
          />
        )}
        ListEmptyComponent={
          <Text className="text-gray-400 text-center mt-12">Belum ada yang apply.</Text>
        }
      />
    </View>
  );
}
