import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
    ConversationSummary,
    fetchConversations,
    fetchUnreadCounts,
} from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function shortTime(iso: string) {
  const d = new Date(iso);
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
}

export default function Inbox() {
  const { session } = useAuth();
  const router = useRouter();
  const me = session?.user.id;

  const [items, setItems] = useState<ConversationSummary[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!me) return;
    try {
      const [c, u] = await Promise.all([
        fetchConversations(),
        fetchUnreadCounts(me),
      ]);
      setItems(c);
      setUnread(u);
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  }, [me]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  // Muat semula bila ada mesej baru masuk (RLS hanya hantar mesej milik kita)
  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel("inbox")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.text} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FlatList
        data={items}
        keyExtractor={(c) => c.id}
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={{ flexGrow: 1 }}
        ListHeaderComponent={<Text style={styles.heading}>Inbox</Text>}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No messages yet.</Text>
            <Text style={styles.emptyText}>
              Open a listing and tap Contact seller to start a chat.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const other = me === item.buyer_id ? item.seller : item.buyer;
          const count = unread[item.id] ?? 0;
          const cover = item.listing?.images?.[0];
          return (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              onPress={() =>
                router.push({ pathname: "/chat/[id]", params: { id: item.id } })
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
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.topLine}>
                  <Text style={styles.name} numberOfLines={1}>
                    {other?.full_name ?? "User"}
                  </Text>
                  <Text style={styles.time}>
                    {shortTime(item.last_message_at)}
                  </Text>
                </View>
                <Text style={styles.listingTitle} numberOfLines={1}>
                  {item.listing?.title ?? "Listing unavailable"}
                </Text>
                <Text
                  style={[styles.preview, count > 0 && styles.previewUnread]}
                  numberOfLines={1}
                >
                  {item.last_message}
                </Text>
              </View>
              {count > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {count > 9 ? "9+" : count}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        }}
      />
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
  heading: {
    fontFamily: theme.fonts.display,
    fontSize: 34,
    letterSpacing: -1,
    color: theme.colors.text,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  thumb: { width: 56, height: 64, borderRadius: theme.radius.sm },
  topLine: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  name: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
    flexShrink: 1,
  },
  time: {
    fontFamily: theme.fonts.body,
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  listingTitle: {
    fontFamily: theme.fonts.body,
    fontSize: 12,
    color: theme.colors.primary,
  },
  preview: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  previewUnread: { fontFamily: theme.fonts.bodyBold, color: theme.colors.text },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 2,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 11,
    color: theme.colors.white,
  },
  empty: { paddingTop: 40, paddingHorizontal: theme.spacing.xl, gap: 4 },
  emptyTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  emptyText: { fontFamily: theme.fonts.body, color: theme.colors.textMuted },
});
