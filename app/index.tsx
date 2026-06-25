import { View, ActivityIndicator } from "react-native";
import { Redirect } from "expo-router";
import { useAuthStore } from "@/stores/authStore";

// Expo Router butuh route yang match path "/" — tanpa ini, cold launch APK
// langsung kena halaman "Unmatched"/404 sebelum useAuthGuard di root layout
// sempat redirect. Screen ini cuma nunggu session check awal lalu redirect.
export default function IndexScreen() {
  const { session, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator color="#16A34A" />
      </View>
    );
  }

  return <Redirect href={session ? "/(tabs)/explore" : "/(auth)/login"} />;
}
