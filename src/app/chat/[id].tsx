import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/IconButton";
import { PriceDisplay } from "@/components/PriceDisplay";
import { SafetyMenu } from "@/components/SafetyMenu";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
  ConversationSummary,
  fetchConversation,
  fetchMessages,
  markConversationRead,
  Message,
  sendMessage,
} from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-MY", {
    hour: "numeric",
    minute: "2-digit",
  });

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const me = session?.user.id;

  const [conv, setConv] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<Message[]>([]); // terbaru dahulu
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/inbox");

  useEffect(() => {
    if (!id) return;
    Promise.all([fetchConversation(id), fetchMessages(id)])
      .then(([c, m]) => {
        setConv(c);
        setMessages(m);
        markConversationRead(id);
      })
      .catch((e) => {
        toast.error(getAuthErrorMessage(e));
        goBack();
      })
      .finally(() => setLoading(false));
  }, [id]);

  // Mesej baru masuk secara realtime
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`chat-${id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          const m = payload.new as Message;
          setMessages((prev) =>
            prev.some((x) => x.id === m.id) ? prev : [m, ...prev],
          );
          if (m.sender_id !== me) markConversationRead(id);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, me]);

  const onSend = async () => {
    const body = text.trim();
    if (!body || !me || !id || sending) return;
    setSending(true);
    setText("");
    try {
      const m = await sendMessage(id, me, body);
      setMessages((prev) =>
        prev.some((x) => x.id === m.id) ? prev : [m, ...prev],
      );
    } catch (e) {
      setText(body);
      toast.error(getAuthErrorMessage(e));
    } finally {
      setSending(false);
    }
  };

  if (loading || !conv) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  const other = me === conv.buyer_id ? conv.seller : conv.buyer;
  const cover = conv.listing?.images?.[0];
  const canSend = !!text.trim() && !sending;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Go back" onPress={goBack} />
        <Avatar uri={other?.avatar_url} name={other?.full_name} size={40} />
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {other?.full_name ?? "User"}
          </Text>
          {other?.is_student_verified && <StudentBadge />}
        </View>
        <SafetyMenu
          targetAvatarUrl={other?.avatar_url}
          listingTitle={conv.listing?.title}
          targetUserId={me === conv.buyer_id ? conv.seller_id : conv.buyer_id}
          targetName={other?.full_name}
          listingId={conv.listing?.id}
          onBlocked={goBack}
        />
      </View>

      {conv.listing && (
        <Pressable
          style={styles.listing}
          accessibilityRole="button"
          accessibilityLabel="Open listing"
          onPress={() =>
            router.push({
              pathname: "/listing/[id]",
              params: { id: conv.listing!.id },
            })
          }
        >
          {cover ? (
            <Image
              source={{ uri: cover }}
              style={styles.thumb}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.thumb, styles.thumbEmpty]}>
              <Ionicons
                name="image-outline"
                size={18}
                color={theme.colors.disabled}
              />
            </View>
          )}
          <View style={styles.listingText}>
            <Text style={styles.listingTitle} numberOfLines={1}>
              {conv.listing.title}
            </Text>
            <PriceDisplay value={conv.listing.price} size="sm" />
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={theme.colors.disabled}
          />
        </Pressable>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <FlatList
          data={messages}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>Say hi and ask about the item.</Text>
          }
          renderItem={({ item }) => {
            const mine = item.sender_id === me;
            return (
              <View
                style={[styles.bubbleWrap, mine ? styles.right : styles.left]}
              >
                <View
                  style={[styles.bubble, mine ? styles.mine : styles.theirs]}
                >
                  <Text
                    style={[styles.body, mine && { color: theme.colors.white }]}
                  >
                    {item.body}
                  </Text>
                </View>
                <Text style={styles.time}>
                  {clock(item.created_at)}
                  {mine && item.read_at ? " · Read" : ""}
                </Text>
              </View>
            );
          }}
        />

        <View style={styles.inputBar}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Type a message"
            placeholderTextColor={theme.colors.disabled}
            style={styles.input}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={onSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            style={[styles.send, canSend && styles.sendActive]}
          >
            <Ionicons
              name="arrow-up"
              size={22}
              color={canSend ? theme.colors.white : theme.colors.disabled}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingRight: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: theme.border.width,
    borderBottomColor: theme.colors.border,
  },
  nameRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  name: {
    flexShrink: 1,
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  listing: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: theme.border.width,
    borderBottomColor: theme.colors.border,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.placeholder,
  },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  listingText: { flex: 1, gap: 2 },
  listingTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  list: { padding: theme.spacing.lg, gap: theme.spacing.md },
  empty: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    paddingVertical: 40,
  },
  bubbleWrap: { maxWidth: "82%", gap: 3 },
  left: { alignSelf: "flex-start" },
  right: { alignSelf: "flex-end", alignItems: "flex-end" },
  bubble: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    borderRadius: theme.radius.lg,
  },
  mine: { backgroundColor: theme.colors.primary, borderBottomRightRadius: 4 },
  theirs: {
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderBottomLeftRadius: 4,
  },
  body: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    lineHeight: 21,
    color: theme.colors.text,
  },
  time: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: 12,
    paddingBottom: 12,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
    backgroundColor: theme.colors.background,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.placeholder,
    alignItems: "center",
    justifyContent: "center",
  },
  sendActive: { backgroundColor: theme.colors.primary },
});
