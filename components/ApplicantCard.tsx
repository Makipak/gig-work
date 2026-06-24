import { View, Text, Pressable } from "react-native";
import { Star } from "lucide-react-native";

type ApplicantCardProps = {
  fullName: string;
  ratingAvg: number;
  ratingCount: number;
  claimedAt: string;
  status: "pending" | "accepted" | "rejected" | "cancelled";
  onAccept: () => void;
  onReject: () => void;
  onChat: () => void;
  isResponding: boolean;
};

const AVATAR_COLORS = ["bg-green-100 text-primary", "bg-blue-100 text-blue-600", "bg-gray-100 text-gray-400"];

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return `${Math.floor(hours / 24)} hari lalu`;
}

function Stars({ rating }: { rating: number }) {
  const rounded = Math.round(rating);
  return (
    <View className="flex-row gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          size={12}
          color={i < rounded ? "#F59E0B" : "#E5E7EB"}
          fill={i < rounded ? "#F59E0B" : "none"}
        />
      ))}
    </View>
  );
}

export function ApplicantCard({
  fullName,
  ratingAvg,
  ratingCount,
  claimedAt,
  status,
  onAccept,
  onReject,
  onChat,
  isResponding,
}: ApplicantCardProps) {
  const colorClass = status === "rejected" ? AVATAR_COLORS[2] : AVATAR_COLORS[0];
  const [bgClass, textClass] = colorClass.split(" ");

  return (
    <View className="bg-white rounded-2xl shadow-sm p-4 mb-3">
      <View className="flex-row gap-3 mb-3">
        <View className={`w-12 h-12 rounded-full ${bgClass} items-center justify-center flex-shrink-0`}>
          <Text className={`font-bold text-[15px] ${textClass}`}>{initials(fullName)}</Text>
        </View>
        <View className="flex-1">
          <View className="flex-row justify-between items-start">
            <Text className={`font-bold text-[15px] ${status === "rejected" ? "text-gray-500" : "text-gray-900"}`}>
              {fullName}
            </Text>
            <Text className="text-gray-400 text-[11px]">{timeAgo(claimedAt)}</Text>
          </View>
          <View className="flex-row items-center gap-1.5 mt-1">
            <Stars rating={ratingAvg} />
            <Text className="text-gray-400 text-xs">
              {ratingAvg.toFixed(1)} ({ratingCount} ulasan)
            </Text>
          </View>
          {status === "rejected" && <Text className="text-gray-400 text-[13px] mt-1.5">Ditolak</Text>}
        </View>
      </View>

      {status === "pending" && (
        <View className="flex-row gap-2">
          <Pressable
            className="flex-1 h-[38px] bg-primary rounded-lg items-center justify-center"
            onPress={onAccept}
            disabled={isResponding}
          >
            <Text className="text-white font-semibold text-sm">Terima</Text>
          </Pressable>
          <Pressable
            className="flex-1 h-[38px] bg-gray-100 rounded-lg items-center justify-center"
            onPress={onReject}
            disabled={isResponding}
          >
            <Text className="text-gray-700 font-semibold text-sm">Tolak</Text>
          </Pressable>
        </View>
      )}

      {status === "accepted" && (
        <View className="flex-row items-center justify-between">
          <View className="bg-green-100 rounded-full px-3 py-1.5">
            <Text className="text-primary font-semibold text-xs">Diterima</Text>
          </View>
          <Pressable
            className="h-[34px] border-[1.5px] border-primary rounded-lg px-3.5 items-center justify-center"
            onPress={onChat}
          >
            <Text className="text-primary font-semibold text-[13px]">Chat</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
