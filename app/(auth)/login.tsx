import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert, Image } from "react-native";
import { Link } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EyeOff, Eye } from "lucide-react-native";
import { supabase } from "@/lib/supabase";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogin() {
    setIsSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setIsSubmitting(false);

    if (error) {
      Alert.alert("Login gagal", error.message);
    }
    // Kalau sukses, redirect ditangani otomatis oleh useAuthGuard di root layout
  }

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
      <View className="h-[340px] bg-primary items-center justify-center relative overflow-hidden">
        <View className="absolute -top-10 -right-10 w-[180px] h-[180px] rounded-full bg-white/10" />
        <View className="absolute -bottom-5 -left-8 w-[120px] h-[120px] rounded-full bg-white/5" />
        <Image
          source={require("../../assets/icon.png")}
          className="w-20 h-20 rounded-[20px] mb-5"
          style={{ shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }}
        />
        <Text className="text-white text-3xl font-extrabold mb-2.5">GigWork</Text>
        <Text className="text-white/70 text-sm">Dapet duit dari hal kecil di sekitarmu</Text>
      </View>

      <View className="flex-1 px-7 pt-9 pb-10">
        <View className="mb-7">
          <Text className="text-gray-400 text-xs font-medium uppercase tracking-wide mb-2.5">
            Email
          </Text>
          <TextInput
            className="border-b-2 border-gray-200 py-2 text-base text-gray-900"
            placeholder="nama@email.com"
            placeholderTextColor="#D1D5DB"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View className="mb-9">
          <Text className="text-gray-400 text-xs font-medium uppercase tracking-wide mb-2.5">
            Password
          </Text>
          <View className="flex-row items-center justify-between border-b-2 border-primary py-2">
            <TextInput
              className="flex-1 text-base text-gray-900"
              placeholder="••••••••"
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
          <Pressable className="self-end mt-2.5">
            <Text className="text-primary text-sm font-medium">Lupa password?</Text>
          </Pressable>
        </View>

        <Pressable
          className="bg-primary rounded-2xl h-[54px] items-center justify-center mb-auto"
          onPress={handleLogin}
          disabled={isSubmitting}
        >
          <Text className="text-white font-bold text-base">
            {isSubmitting ? "Memproses..." : "Masuk"}
          </Text>
        </Pressable>

        <View className="flex-row justify-center gap-1 items-center mt-7">
          <Text className="text-gray-500 text-sm">Belum punya akun?</Text>
          <Link href="/(auth)/register" asChild>
            <Pressable>
              <Text className="text-primary text-sm font-bold">Daftar sekarang</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </View>
  );
}
