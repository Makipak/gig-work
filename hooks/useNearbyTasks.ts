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
  const location = await Location.getCurrentPositionAsync({});
  return { lat: location.coords.latitude, lng: location.coords.longitude };
}

export function useNearbyTasks(radiusMeters = 5000) {
  return useQuery({
    queryKey: ["nearby-tasks", radiusMeters],
    queryFn: async (): Promise<NearbyTask[]> => {
      const { lat, lng } = await getCurrentCoords();

      // Panggil RPC function di Supabase (lihat supabase/schema.sql),
      // BUKAN raw SQL dari client.
      const { data, error } = await supabase.rpc("nearby_tasks", {
        user_lat: lat,
        user_lng: lng,
        radius_meters: radiusMeters,
      });

      if (error) throw error;
      return data ?? [];
    },
  });
}
