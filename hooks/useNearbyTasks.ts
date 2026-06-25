import { useQuery } from "@tanstack/react-query";
import * as Location from "expo-location";
import { supabase } from "@/lib/supabase";

type NearbyTask = {
  id: string;
  title: string;
  price: number;
  category: string | null;
  slots_needed: number;
  slots_filled: number;
  distance_meters: number;
};

async function getCurrentCoords() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Izin lokasi ditolak. Aktifkan dulu di pengaturan HP.");
  }
  const location = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return { lat: location.coords.latitude, lng: location.coords.longitude };
}

// Dipisah dari useNearbyTasks supaya ganti-ganti filter radius (chip 1/3/5/10km)
// nggak minta fix GPS ulang tiap kali — itu yang bikin Explore kerasa lemot.
// staleTime panjang karena posisi user nggak perlu se-real-time itu buat sekadar
// filter radius; kalau perlu refresh manual, query ini bisa di-invalidate terpisah.
function useCurrentLocation() {
  return useQuery({
    queryKey: ["current-location"],
    queryFn: getCurrentCoords,
    staleTime: 1000 * 60 * 5, // 5 menit
  });
}

export function useNearbyTasks(radiusMeters = 5000) {
  const locationQuery = useCurrentLocation();
  const coords = locationQuery.data;

  const tasksQuery = useQuery({
    queryKey: ["nearby-tasks", radiusMeters, coords?.lat, coords?.lng],
    queryFn: async (): Promise<NearbyTask[]> => {
      if (!coords) throw new Error("Lokasi belum tersedia");

      // Panggil RPC function di Supabase (lihat supabase/schema.sql),
      // BUKAN raw SQL dari client.
      const { data, error } = await supabase.rpc("nearby_tasks", {
        user_lat: coords.lat,
        user_lng: coords.lng,
        radius_meters: radiusMeters,
      });

      if (error) throw error;
      return data ?? [];
    },
    enabled: !!coords,
  });

  return {
    ...tasksQuery,
    isLoading: locationQuery.isLoading || (!!coords && tasksQuery.isLoading),
    isError: locationQuery.isError || tasksQuery.isError,
    error: locationQuery.error ?? tasksQuery.error,
    refetch: () => {
      locationQuery.refetch();
      return tasksQuery.refetch();
    },
  };
}
