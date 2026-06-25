import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert, ScrollView } from "react-native";
import { Link } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EyeOff, Eye } from "lucide-react-native";
import { supabase } from "@/lib/supabase";

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleRegister() {
    if (!fullName || !phone || !email || !password) {
      Alert.alert("Lengkapi dulu", "Semua field wajib diisi.");
      return;
    }

    setIsSubmitting(true);

    // .trim() penting di sini — keyboard Android (Gboard dkk) sering otomatis
    // nyisipin spasi di akhir kata pas autocomplete/suggestion dipencet, dan
    // itu nggak keliatan di TextInput satu baris. Tanpa trim, email kayak
    // "user@gmail.com " (ada spasi) bakal ditolak GoTrue dengan error
    // "Email address ... is invalid" — gampang bikin bingung karena keliatan
    // valid di mata kita.
    const cleanEmail = email.trim().toLowerCase();

    // 1. Daftar ke Supabase Auth
    const { data, error: authError } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
    });

    if (authError || !data.user) {
      setIsSubmitting(false);
      Alert.alert("Registrasi gagal", authError?.message ?? "Terjadi kesalahan");
      return;
    }

    // 2. Insert profile publik + simpan nomor telepon di tabel private terpisah
    //    (phone TIDAK pernah ditampilkan ke user lain — lihat schema.sql)
    // Dijalankan paralel (Promise.all) karena dua insert ini independen satu sama
    // lain — sebelumnya sequential, nambah satu round-trip network yang nggak perlu.
    const [{ error: profileError }, { error: phoneError }] = await Promise.all([
      supabase.from("profiles").insert({ id: data.user.id, full_name: fullName }),
      supabase.from("profile_private").insert({ profile_id: data.user.id, phone }),
    ]);

    setIsSubmitting(false);

    if (profileError || phoneError) {
      Alert.alert("Registrasi gagal", (profileError ?? phoneError)?.message);
      return;
    }

    Alert.alert("Berhasil", "Akun berhasil dibuat. Silakan cek email untuk verifikasi.");
  }

  return (
    <ScrollView
      className="flex-1 bg-white"
      contentContainerClassName="px-6 pb-10"
      contentContainerStyle={{ paddingTop: insets.top + 24 }}
    >
      <Text className="text-[28px] font-bold text-gray-900 mb-5">Daftar Akun</Text>

      <View className="mb-4">
        <Text className="text-sm font-semibold text-gray-700 mb-2">Nama Lengkap</Text>
        <TextInput
          className="h-[52px] border-[1.5px] border-gray-200 rounded-xl px-4 text-[15px] text-gray-900"
          placeholder="Masukkan nama lengkap"
          placeholderTextColor="#D1D5DB"
          value={fullName}
          onChangeText={setFullName}
        />
      </View>

      <View className="mb-4">
        <Text className="text-sm font-semibold text-gray-700 mb-2">Nomor Telepon</Text>
        <TextInput
          className="h-[52px] border-[1.5px] border-gray-200 rounded-xl px-4 text-[15px] text-gray-900"
          placeholder="08xxxxxxxxxx"
          placeholderTextColor="#D1D5DB"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />
        <Text className="text-xs text-gray-400 mt-1.5">
          Hanya untuk verifikasi & keamanan akun — tidak ditampilkan ke user lain.
        </Text>
      </View>

      <View className="mb-4">
        <Text className="text-sm font-semibold text-gray-700 mb-2">Email</Text>
        <TextInput
          className="h-[52px] border-[1.5px] border-gray-200 rounded-xl px-4 text-[15px] text-gray-900"
          placeholder="nama@email.com"
          placeholderTextColor="#D1D5DB"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />
      </View>

      <View className="mb-7">
        <Text className="text-sm font-semibold text-gray-700 mb-2">Password</Text>
        <View className="h-[52px] border-[1.5px] border-gray-200 rounded-xl px-4 flex-row items-center justify-between">
          <TextInput
            className="flex-1 text-[15px] text-gray-900"
            placeholder="Minimal 8 karakter"
            placeholderTextColor="#D1D5DB"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
          />
          <Pressable onPress={() => setShowPassword((v) => !v)}>
            {showPassword ? (
              <Eye size={20} color="#9CA3AF" />
            ) : (
              <EyeOff size={20} color="#9CA3AF" />
            )}
          </Pressable>
        </View>
      </View>

      <Pressable
        className="h-[52px] bg-primary rounded-xl items-center justify-center mb-5"
        onPress={handleRegister}
        disabled={isSubmitting}
      >
        <Text className="text-white font-bold text-base">
          {isSubmitting ? "Memproses..." : "Buat Akun"}
        </Text>
      </Pressable>

      <View className="flex-row justify-center gap-1 items-center">
        <Text className="text-gray-500 text-sm">Sudah punya akun?</Text>
        <Link href="/(auth)/login" asChild>
          <Pressable>
            <Text className="text-primary text-sm font-bold">Masuk</Text>
          </Pressable>
        </Link>
      </View>
    </ScrollView>
  );
}
