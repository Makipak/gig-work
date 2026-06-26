import { useCallback, useEffect, useState } from "react";
import { View, Text } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  GiftedChat,
  Bubble,
  InputToolbar,
  Composer,
  Send,
  type IMessage,
} from "react-native-gifted-chat";
import { Send as SendIcon } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/stores/authStore";

// Konversi row `messages` dari Supabase jadi format IMessage yang dipahami gifted-chat
function toGiftedMessage(row: any): IMessage {
  return {
    _id: row.id,
    text: row.content,
    createdAt: new Date(row.created_at),
    user: { _id: row.sender_id },
  };
}

// GiftedChat ngasih _id lokal acak ke pesan yang baru diketik (beda dari uuid
// yang nanti di-generate Postgres). Karena dedup di listener realtime
// nyocokin _id, mismatch ini bikin pesan kekirim sekilas jadi dua bubble
// sebelum akhirnya... nggak pernah ke-dedup juga. Makanya id-nya kita generate
// sendiri di client, dipakai sama-sama buat optimistic message & insert ke DB.
function generateMessageId() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function ChatScreen() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((s) => s.user?.id);
  const [messages, setMessages] = useState<IMessage[]>([]);

  // Info header: judul task + lawan bicara (poster <-> worker yang diterima)
  const { data: chatInfo } = useQuery({
    queryKey: ["chat-info", taskId, userId],
    queryFn: async () => {
      const { data: task, error: taskError } = await supabase
        .from("tasks")
        .select("title, poster_id, profiles!poster_id(full_name)")
        .eq("id", taskId)
        .single();
      if (taskError) throw taskError;

      const isPoster = task.poster_id === userId;
      if (isPoster) {
        const { data: claim } = await supabase
          .from("task_claims")
          .select("profiles!task_claims_worker_id_fkey(full_name)")
          .eq("task_id", taskId)
          .eq("status", "accepted")
          .limit(1)
          .maybeSingle();
        return { taskTitle: task.title, otherName: claim?.profiles?.full_name ?? "Worker" };
      }

      return { taskTitle: task.title, otherName: (task.profiles as any)?.full_name ?? "Poster" };
    },
    enabled: !!taskId && !!userId,
  });

  // Load history awal
  useEffect(() => {
    if (!taskId) return;

    supabase
      .from("messages")
      .select("*")
      .eq("task_id", taskId)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) setMessages(data.map(toGiftedMessage));
      });
  }, [taskId]);

  // Subscribe realtime — INI screen-level (bukan global), karena cuma relevan
  // selagi user lagi buka chat room ini. Beda dari NotificationProvider yang global.
  useEffect(() => {
    if (!taskId) return;

    const channel = supabase
      .channel(`chat-${taskId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `task_id=eq.${taskId}` },
        (payload) => {
          const incoming = toGiftedMessage(payload.new);
          // Hindari duplikat kalau pesan ini hasil kirim sendiri (sudah di-append optimistic di onSend)
          setMessages((prev) =>
            prev.some((m) => m._id === incoming._id) ? prev : GiftedChat.append(prev, [incoming])
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [taskId]);

  const onSend = useCallback(
    async (newMessages: IMessage[] = []) => {
      const [msg] = newMessages;
      if (!userId) return; // defensif — screen ini cuma keakses kalau sudah login

      const id = generateMessageId();
      setMessages((prev) => GiftedChat.append(prev, [{ ...msg, _id: id }])); // optimistic update

      const { error } = await supabase.from("messages").insert({
        id,
        task_id: taskId,
        sender_id: userId,
        content: msg.text,
      });

      if (error) {
        // rollback optimistic update kalau insert gagal (misal RLS nolak karena belum accepted)
        setMessages((prev) => prev.filter((m) => m._id !== id));
      }
    },
    [taskId, userId]
  );

  return (
    <View className="flex-1 bg-white">
      {chatInfo && (
        <View className="flex-row items-center gap-2.5 px-4 py-3 bg-white shadow-sm">
          <View className="w-9 h-9 rounded-full bg-green-100 items-center justify-center flex-shrink-0">
            <Text className="text-primary font-bold text-xs">{initials(chatInfo.otherName)}</Text>
          </View>
          <View>
            <Text className="font-bold text-base text-gray-900">{chatInfo.otherName}</Text>
            <Text className="text-gray-400 text-xs mt-0.5" numberOfLines={1}>
              {chatInfo.taskTitle}
            </Text>
          </View>
        </View>
      )}
      <GiftedChat
        messages={messages}
        onSend={onSend}
        user={{ _id: userId ?? "" }}
        renderAvatar={null}
        renderBubble={(props) => (
          <Bubble
            {...props}
            wrapperStyle={{
              right: { backgroundColor: "#16A34A" },
              left: { backgroundColor: "#F3F4F6" },
            }}
          />
        )}
        renderInputToolbar={(props) => (
          <InputToolbar
            {...props}
            containerStyle={{
              borderTopWidth: 1,
              borderTopColor: "#E5E7EB",
              paddingHorizontal: 16,
              paddingTop: 10,
              paddingBottom: 10 + insets.bottom,
              marginLeft: 0,
              marginRight: 0,
            }}
            primaryStyle={{ alignItems: "center" }}
          />
        )}
        renderComposer={(props) => (
          <Composer
            {...props}
            textInputStyle={{
              flex: 1,
              backgroundColor: "#F3F4F6",
              borderRadius: 24,
              paddingHorizontal: 16,
              paddingTop: 10,
              paddingBottom: 10,
              marginLeft: 0,
              marginRight: 8,
              fontSize: 15,
              lineHeight: 20,
            }}
          />
        )}
        renderSend={(props) => (
          <Send {...props} containerStyle={{ justifyContent: "center", alignItems: "center" }}>
            <View className="w-11 h-11 rounded-full bg-primary items-center justify-center">
              <SendIcon size={20} color="white" />
            </View>
          </Send>
        )}
      />
    </View>
  );
}
