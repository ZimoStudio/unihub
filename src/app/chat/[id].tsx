import { SafetyMenu } from "@/components/SafetyMenu";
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
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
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
  new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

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
        <ActivityIndicator color={theme.colors.text} />
      </View>
    );
  }

  const other = me === conv.buyer_id ? conv.seller : conv.buyer;
  const cover = conv.listing?.images?.[0];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={goBack} hitSlop={12}>
          <Text style={styles.back}>← Back</Text>
        </Pressable>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {other?.full_name ?? "User"}
          </Text>
          {other?.is_student_verified && (
            <View style={styles.student}>
              <Text style={styles.studentText}>STUDENT</Text>
            </View>
          )}
          <View style={{ marginLeft: "auto" }}>
            <SafetyMenu
              targetUserId={
                me === conv.buyer_id ? conv.seller_id : conv.buyer_id
              }
              targetName={other?.full_name}
              listingId={conv.listing?.id}
              onBlocked={goBack}
            />
          </View>
        </View>
      </View>

      {conv.listing && (
        <Pressable
          style={styles.listing}
          onPress={() =>
            router.push({
              pathname: "/listing/[id]",
              params: { id: conv.listing!.id },
            })
          }
        >
          {cover ? (
            <Image source={{ uri: cover }} style={styles.thumb} />
          ) : (
            <View
              style={[
                styles.thumb,
                { backgroundColor: theme.colors.primarySoft },
              ]}
            />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.listingTitle} numberOfLines={1}>
              {conv.listing.title}
            </Text>
            <Text style={styles.listingPrice}>
              RM {Number(conv.listing.price).toFixed(0)}
            </Text>
          </View>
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
            <Text style={[styles.empty, { transform: [{ scaleY: -1 }] }]}>
              Say hi and ask about the item.
            </Text>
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
                    style={[
                      styles.body,
                      mine && { color: theme.colors.surface },
                    ]}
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
            placeholder="Type a message..."
            placeholderTextColor={theme.colors.disabled}
            style={styles.input}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={onSend}
            disabled={!text.trim() || sending}
            style={[
              styles.send,
              (!text.trim() || sending) && { opacity: 0.35 },
            ]}
          >
            <Text style={styles.sendText}>Send</Text>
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
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  back: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: {
    fontFamily: theme.fonts.display,
    fontSize: 24,
    letterSpacing: -0.6,
    color: theme.colors.text,
    flexShrink: 1,
  },
  student: {
    backgroundColor: theme.colors.accent,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 2,
  },
  studentText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.8,
    color: theme.colors.text,
  },
  listing: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    marginHorizontal: theme.spacing.lg,
    marginTop: theme.spacing.md,
    borderWidth: 1.5,
    borderColor: theme.colors.text,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
  },
  thumb: { width: 44, height: 44, borderRadius: theme.radius.sm },
  listingTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 14,
    color: theme.colors.text,
  },
  listingPrice: {
    fontFamily: theme.fonts.heading,
    fontSize: 14,
    color: theme.colors.primary,
  },
  list: { padding: theme.spacing.lg, gap: theme.spacing.md },
  empty: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    paddingVertical: 40,
  },
  bubbleWrap: { maxWidth: "82%", gap: 3 },
  left: { alignSelf: "flex-start" },
  right: { alignSelf: "flex-end", alignItems: "flex-end" },
  bubble: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    borderRadius: theme.radius.md,
  },
  mine: { backgroundColor: theme.colors.text, borderBottomRightRadius: 2 },
  theirs: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderBottomLeftRadius: 2,
  },
  body: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    lineHeight: 21,
    color: theme.colors.text,
  },
  time: {
    fontFamily: theme.fonts.body,
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  input: {
    flex: 1,
    maxHeight: 110,
    minHeight: 44,
    paddingHorizontal: theme.spacing.md,
    paddingTop: 12,
    paddingBottom: 12,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
    backgroundColor: theme.colors.background,
  },
  send: {
    height: 44,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  sendText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.surface,
  },
});
