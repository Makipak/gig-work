import { useState } from "react";
import { View, Text, FlatList, ActivityIndicator, RefreshControl, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNearbyTasks } from "@/hooks/useNearbyTasks";
import { TaskCard } from "@/components/TaskCard";

const RADIUS_OPTIONS_KM = [1, 3, 5, 10];

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const [radiusKm, setRadiusKm] = useState(3);
  const { data: tasks, isLoading, isError, error, refetch, isRefetching } = useNearbyTasks(radiusKm * 1000);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator color="#16A34A" />
      </View>
    );
  }

  if (isError) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-danger text-center">{(error as Error).message}</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-100">
      <View className="bg-white shadow-sm" style={{ paddingTop: insets.top }}>
        <View className="px-4 pt-3 pb-2.5">
          <Text className="text-xl font-bold text-gray-900">Task di Sekitarmu</Text>
        </View>
        <View className="flex-row gap-2 px-4 pb-3.5">
          {RADIUS_OPTIONS_KM.map((km) => {
            const active = km === radiusKm;
            return (
              <Pressable
                key={km}
                onPress={() => setRadiusKm(km)}
                className={`rounded-full px-3.5 py-1.5 ${active ? "bg-primary" : "bg-gray-100"}`}
              >
                <Text className={`text-[13px] ${active ? "text-white font-semibold" : "text-gray-500 font-medium"}`}>
                  {km} km
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerClassName="p-4"
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
        renderItem={({ item }) => (
          <TaskCard
            id={item.id}
            title={item.title}
            price={item.price}
            category={item.category}
            distanceMeters={item.distance_meters}
            slotsNeeded={item.slots_needed}
            slotsFilled={item.slots_filled}
          />
        )}
        ListEmptyComponent={
          <Text className="text-gray-400 text-center mt-12">
            Belum ada task di sekitar kamu. Coba perbesar radius pencarian.
          </Text>
        }
      />
    </View>
  );
}
