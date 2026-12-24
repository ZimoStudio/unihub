import { Avatar } from "@/components/Avatar";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Skeleton } from "@/components/Skeleton";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
  ConversationSummary,
  fetchConversations,
  fetchUnreadCounts,
  hideConversation,
} from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const AVATAR = 52;

function shortTime(iso: string) {
  const d = new Date(iso);
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return d.toLocaleDateString("en-MY", { day: "numeric", month: "short" });
}

function Separator() {
  return (
    <View style={styles.separatorWrap}>
      <View style={styles.separator} />
    </View>
  );
}

function InboxSkeleton() {
  return (
    <View>
      {Array.from({ length: 6 }, (_, i) => (
        <View key={i} style={styles.row}>
          <Skeleton width={AVATAR} height={AVATAR} radius={AVATAR / 2} />
          <View style={styles.main}>
            <Skeleton height={14} width="45%" />
            <Skeleton height={12} width="65%" />
            <Skeleton height={12} width="80%" />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function Inbox() {
  const { session, isReadOnly } = useAuth();
  const router = useRouter();
  const me = session?.user.id;

  const [items, setItems] = useState<ConversationSummary[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pulang mesej ralat, atau null jika berjaya
  const load = useCallback(async (): Promise<string | null> => {
    if (!me) return null;
    try {
      const [c, u] = await Promise.all([
        fetchConversations(),
        fetchUnreadCounts(me),
      ]);
      setItems(c);
      setUnread(u);
      setError(null);
      return null;
    } catch (e) {
      const message = getAuthErrorMessage(e);
      setError(message);
      return message;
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
        () => {
          load();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    const message = await load();
    if (message) toast.error(message);
    setRefreshing(false);
  };

  const onRetry = () => {
    setLoading(true);
    load().finally(() => setLoading(false));
  };

  const confirmHide = (conversationId: string, name: string) => {
    if (isReadOnly) return;
    Alert.alert(
      "Hide conversation?",
      `This conversation with ${name} will be removed from your inbox. The other person can still see it.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Hide",
          style: "destructive",
          onPress: async () => {
            try {
              await hideConversation(conversationId);

              setItems((current) =>
                current.filter((item) => item.id !== conversationId),
              );

              setUnread((current) => {
                const updated = { ...current };
                delete updated[conversationId];
                return updated;
              });
            } catch (e) {
              toast.error(getAuthErrorMessage(e));
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <Text style={styles.heading}>Inbox</Text>

      {loading ? (
        <InboxSkeleton />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(c) => c.id}
          refreshing={refreshing}
          onRefresh={onRefresh}
          contentContainerStyle={{ flexGrow: 1 }}
          ItemSeparatorComponent={Separator}
          ListEmptyComponent={
            error ? (
              <ErrorState message={error} onRetry={onRetry} />
            ) : (
              <EmptyState
                icon="chatbubbles-outline"
                title="No messages yet"
                message="Open a listing and tap Contact seller to start a chat."
                actionLabel="Browse listings"
                onAction={() => router.push("/")}
              />
            )
          }
          renderItem={({ item }) => {
            const other = me === item.buyer_id ? item.seller : item.buyer;
            const name = other?.full_name ?? "User";
            const count = unread[item.id] ?? 0;
            return (
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  pressed && { opacity: 0.7 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Chat with ${name}${count > 0 ? `, ${count} unread` : ""}`}
                onPress={() =>
                  router.push({
                    pathname: "/chat/[id]",
                    params: { id: item.id },
                  })
                }
                onLongPress={
                  !isReadOnly ? () => confirmHide(item.id, name) : undefined
                }
                delayLongPress={500}
              >
                <Avatar uri={other?.avatar_url} name={name} size={AVATAR} />

                <View style={styles.main}>
                  <Text style={styles.name} numberOfLines={1}>
                    {name}
                  </Text>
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

                <View style={styles.side}>
                  <Text style={[styles.time, count > 0 && styles.timeUnread]}>
                    {shortTime(item.last_message_at)}
                  </Text>
                  {count > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {count > 9 ? "9+" : count}
                      </Text>
                    </View>
                  )}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  heading: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
    padding: theme.spacing.lg,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
  },
  main: { flex: 1, gap: 2 },
  name: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  listingTitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  preview: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  previewUnread: { fontFamily: theme.fonts.bodyBold, color: theme.colors.text },
  side: {
    alignSelf: "stretch",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  time: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  timeUnread: { fontFamily: theme.fonts.bodyBold, color: theme.colors.primary },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.white,
  },
  separatorWrap: { backgroundColor: theme.colors.surface },
  separator: {
    height: theme.border.width,
    marginLeft: theme.spacing.lg + AVATAR + theme.spacing.md,
    backgroundColor: theme.colors.border,
  },
});
