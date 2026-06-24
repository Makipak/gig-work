import { Tabs } from "expo-router";
import { Text, View } from "react-native";
import { Search, ClipboardList, User } from "lucide-react-native";
import { useNotifications } from "@/providers/NotificationProvider";

function NotificationBadge() {
  const { unreadCount } = useNotifications();
  if (unreadCount === 0) return null;

  return (
    <View className="absolute -top-1 -right-3 bg-danger rounded-full min-w-[18px] h-[18px] items-center justify-center px-1">
      <Text className="text-white text-[10px] font-bold">
        {unreadCount > 9 ? "9+" : unreadCount}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#16A34A",
        tabBarInactiveTintColor: "#6B7280",
        tabBarLabelStyle: { fontSize: 10, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="explore"
        options={{
          title: "Cari Task",
          tabBarIcon: ({ color }) => <Search size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="my-tasks"
        options={{
          title: "Task Saya",
          tabBarIcon: ({ color }) => (
            <View>
              <ClipboardList size={22} color={color} />
              <NotificationBadge />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarIcon: ({ color }) => <User size={22} color={color} />,
        }}
      />
    </Tabs>
  );
}
