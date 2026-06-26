import "../global.css";
import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { queryClient } from "@/lib/queryClient";
import { useAuthStore, initAuthListener } from "@/stores/authStore";
import { NotificationProvider } from "@/providers/NotificationProvider";

// Guard: redirect ke (auth) group kalau belum login,
// redirect ke (tabs) kalau udah login tapi masih di halaman auth.
function useAuthGuard() {
  const { session, isLoading } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (session && inAuthGroup) {
      router.replace("/(tabs)/explore");
    }
  }, [session, isLoading, segments]);
}

function RootLayoutNav() {
  useAuthGuard();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="task/[id]/index" options={{ headerShown: true, title: "Detail Task" }} />
      <Stack.Screen name="task/create" options={{ headerShown: true, title: "Buat Task" }} />
      <Stack.Screen name="task/[id]/applicants" options={{ headerShown: true, title: "Pelamar" }} />
      <Stack.Screen name="task/[id]/rate" options={{ headerShown: true, title: "Beri Rating" }} />
      <Stack.Screen name="chat/[taskId]" options={{ headerShown: true, title: "Chat" }} />
    </Stack>
  );
}

export default function RootLayout() {
  useEffect(() => {
    const unsubscribe = initAuthListener();
    return unsubscribe;
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <NotificationProvider>
          <RootLayoutNav />
        </NotificationProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
