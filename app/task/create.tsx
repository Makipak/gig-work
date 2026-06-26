import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Minus, Plus, MapPin } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/stores/authStore";

const CATEGORIES = [
  "Kebersihan & Taman",
  "Belanja & Titipan",
  "Antar & Jemput",
  "Perbaikan",
  "Pindahan",
  "Lainnya",
];

export default function CreateTaskScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [price, setPrice] = useState("");
  const [slotsNeeded, setSlotsNeeded] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    const priceNumber = Number(price);

    if (!title || priceNumber < 2000) {
      Alert.alert("Cek lagi", "Judul wajib diisi dan harga minimal Rp 2.000.");
      return;
    }
    if (!userId) {
      Alert.alert("Sesi habis", "Silakan login ulang.");
      return;
    }

    setIsSubmitting(true);

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      setIsSubmitting(false);
      Alert.alert("Izin lokasi dibutuhkan", "Lokasi task diambil dari posisi kamu saat ini.");
      return;
    }
    const loc = await Location.getCurrentPositionAsync({});

    // Format WKT dengan SRID untuk kolom geography(point, 4326)
    const locationWkt = `SRID=4326;POINT(${loc.coords.longitude} ${loc.coords.latitude})`;

    const { error } = await supabase.from("tasks").insert({
      poster_id: userId,
      title,
      description,
      category,
      price: priceNumber,
      slots_needed: slotsNeeded,
      location: locationWkt,
    });

    setIsSubmitting(false);

    if (error) {
      Alert.alert("Gagal membuat task", error.message);
      return;
    }

    // Tanpa ini, list "Saya Posting" di My Tasks nggak nampilin task baru
    // sampai staleTime (30s) lewat — kerasa kayak card-nya lama muncul.
    queryClient.invalidateQueries({ queryKey: ["my-tasks", "posted", userId] });
    router.back();
  }

  return (
    <ScrollView
      className="flex-1 bg-white"
      contentContainerClassName="p-4"
      contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}
    >
      <View className="mb-3.5">
        <Text className="text-sm font-semibold text-gray-700 mb-2">Judul Task</Text>
        <TextInput
          className="h-[52px] border-[1.5px] border-gray-200 rounded-xl px-4 text-sm text-gray-900"
          placeholder="Contoh: Potong rumput halaman depan"
          placeholderTextColor="#D1D5DB"
          value={title}
          onChangeText={setTitle}
        />
      </View>

      <View className="mb-3.5">
        <Text className="text-sm font-semibold text-gray-700 mb-2">Deskripsi</Text>
        <TextInput
          className="border-[1.5px] border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 h-[86px]"
          placeholder="Jelaskan detail pekerjaan, alat yang perlu dibawa, dll..."
          placeholderTextColor="#D1D5DB"
          multiline
          textAlignVertical="top"
          value={description}
          onChangeText={setDescription}
        />
      </View>

      <View className="mb-3.5">
        <Text className="text-sm font-semibold text-gray-700 mb-2.5">Kategori</Text>
        <View className="flex-row flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const active = cat === category;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                className={`rounded-full px-3 py-1.5 ${active ? "bg-primary" : "bg-gray-100"}`}
              >
                <Text className={`text-xs ${active ? "text-white font-semibold" : "text-gray-500"}`}>{cat}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="mb-3.5">
        <Text className="text-sm font-semibold text-gray-700 mb-2">Harga</Text>
        <View className="h-[52px] border-[1.5px] border-gray-200 rounded-xl px-4 flex-row items-center gap-2">
          <Text className="text-gray-500 font-medium text-[15px]">Rp</Text>
          <TextInput
            className="flex-1 text-[15px] text-gray-900"
            placeholder="Masukkan jumlah"
            placeholderTextColor="#D1D5DB"
            keyboardType="numeric"
            value={price}
            onChangeText={setPrice}
          />
        </View>
        <Text className="text-xs text-gray-400 mt-1.5">Minimal Rp 2.000</Text>
      </View>

      <View className="mb-3.5">
        <Text className="text-sm font-semibold text-gray-700 mb-2.5">Jumlah Orang Dibutuhkan</Text>
        <View className="flex-row items-center gap-4">
          <Pressable
            className="w-9 h-9 rounded-full bg-gray-100 items-center justify-center"
            onPress={() => setSlotsNeeded((n) => Math.max(1, n - 1))}
          >
            <Minus size={16} color="#374151" />
          </Pressable>
          <Text className="text-gray-900 font-bold text-xl min-w-[24px] text-center">{slotsNeeded}</Text>
          <Pressable
            className="w-9 h-9 rounded-full bg-gray-100 items-center justify-center"
            onPress={() => setSlotsNeeded((n) => n + 1)}
          >
            <Plus size={16} color="#374151" />
          </Pressable>
        </View>
      </View>

      <View className="mb-5">
        <Text className="text-sm font-semibold text-gray-700 mb-2">Lokasi</Text>
        <View className="bg-gray-50 border-[1.5px] border-gray-200 rounded-xl p-3.5 flex-row gap-2.5 items-start">
          <MapPin size={16} color="#16A34A" />
          <Text className="text-sm text-gray-700 flex-1">Menggunakan lokasi kamu saat ini</Text>
        </View>
      </View>

      <Pressable
        className="h-[52px] bg-primary rounded-xl items-center justify-center"
        onPress={handleSubmit}
        disabled={isSubmitting}
      >
        <Text className="text-white font-bold text-base">
          {isSubmitting ? "Memproses..." : "Posting Task"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}
