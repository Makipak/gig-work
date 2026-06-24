import { View, Text, Pressable } from "react-native";
import { Link } from "expo-router";
import { MapPin } from "lucide-react-native";

type TaskCardProps = {
  id: string;
  title: string;
  price: number;
  category?: string | null;
  distanceMeters?: number;
  slotsNeeded: number;
  slotsFilled: number;
};

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(
    amount
  );
}

function formatDistance(meters?: number) {
  if (meters === undefined) return null;
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

export function TaskCard({ id, title, price, category, distanceMeters, slotsNeeded, slotsFilled }: TaskCardProps) {
  const distance = formatDistance(distanceMeters);
  const slotsLeft = slotsNeeded - slotsFilled;
  const isFull = slotsLeft <= 0;

  return (
    <Link href={`/task/${id}`} asChild>
      <Pressable className="bg-white rounded-2xl p-4 mb-3 active:opacity-70 shadow-sm">
        {isFull && (
          <View className="absolute top-3 right-3 bg-amber-100 rounded-full px-2.5 py-1">
            <Text className="text-warning text-[11px] font-semibold">Penuh</Text>
          </View>
        )}

        <View className={`flex-row justify-between items-start gap-2 mb-2.5 ${isFull ? "pr-14" : ""}`}>
          <Text
            className={`text-[15px] font-semibold flex-1 ${isFull ? "text-gray-400" : "text-gray-900"}`}
            numberOfLines={2}
          >
            {title}
          </Text>
          {!isFull && (
            <Text className="text-warning font-extrabold text-base flex-shrink-0">
              {formatRupiah(price)}
            </Text>
          )}
        </View>

        {isFull && (
          <Text className="text-gray-400 font-extrabold text-base mb-2.5">{formatRupiah(price)}</Text>
        )}

        <View className="flex-row items-center gap-2">
          {category && (
            <Text
              className={`text-[11px] font-medium rounded-full px-2.5 py-1 ${
                isFull ? "text-gray-400 bg-gray-100" : "text-gray-500 bg-gray-100"
              }`}
            >
              {category}
            </Text>
          )}
          {distance && (
            <View className="flex-row items-center gap-1">
              <MapPin size={14} color={isFull ? "#9CA3AF" : "#6B7280"} />
              <Text className={`text-xs ${isFull ? "text-gray-400" : "text-gray-500"}`}>{distance}</Text>
            </View>
          )}
          {!isFull && (
            <Text className="text-xs text-gray-500">{slotsLeft} slot tersisa</Text>
          )}
        </View>
      </Pressable>
    </Link>
  );
}
