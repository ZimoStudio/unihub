import { Avatar } from "@/components/Avatar";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Skeleton } from "@/components/Skeleton";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
  ConversationSummary,
  deleteConversation,
  fetchConversations,
  fetchHiddenConversations,
  fetchUnreadCounts,
  hideConversation,
  unhideConversation,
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

type InboxFilter = "all" | "buyer" | "seller" | "hidden";

const INBOX_FILTERS: { label: string; value: InboxFilter }[] = [
  { label: "All", value: "all" },
  { label: "Buyer", value: "buyer" },
  { label: "Seller", value: "seller" },
  { label: "Hidden", value: "hidden" },
];

export default function Inbox() {
  const { session, isReadOnly } = useAuth();
  const router = useRouter();
  const me = session?.user.id;

  const [items, setItems] = useState<ConversationSummary[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [hiddenItems, setHiddenItems] = useState<ConversationSummary[]>([]);

  const filteredItems =
    filter === "hidden"
      ? hiddenItems
      : items.filter((item) => {
          if (filter === "buyer") return me === item.buyer_id;
          if (filter === "seller") return me === item.seller_id;
          return true;
        });

  // Pulang mesej ralat, atau null jika berjaya
  const load = useCallback(async (): Promise<string | null> => {
    if (!me) return null;
    try {
      const [c, h, u] = await Promise.all([
        fetchConversations(),
        fetchHiddenConversations(),
        fetchUnreadCounts(me),
      ]);

      setItems(c);
      setHiddenItems(h);
      setUnread(u);
      setError(null);
      return null;
    } catch (e) {
      console.error("[INBOX LOAD ERROR]", e);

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

              await load();
              toast.success("Conversation hidden");
            } catch (e) {
              toast.error(getAuthErrorMessage(e));
            }
          },
        },
      ],
    );
  };

  const confirmDelete = (conversationId: string, name: string) => {
    if (isReadOnly) return;

    Alert.alert(
      "Delete conversation?",
      `This conversation with ${name} will be removed from your Inbox. The other person will still have the conversation, and messages and COD records will not be deleted.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteConversation(conversationId);
              await load();
              toast.success("Conversation deleted from your Inbox");
            } catch (e) {
              toast.error(getAuthErrorMessage(e));
            }
          },
        },
      ],
    );
  };

  const onUnhide = async (conversationId: string) => {
    if (isReadOnly) return;

    try {
      await unhideConversation(conversationId);

      setHiddenItems((current) =>
        current.filter((item) => item.id !== conversationId),
      );

      await load();
      toast.success("Conversation restored to Inbox");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <Text style={styles.heading}>Inbox</Text>

      <View style={styles.filters}>
        {INBOX_FILTERS.map((option) => {
          const active = filter === option.value;

          return (
            <Pressable
              key={option.value}
              style={[styles.filterButton, active && styles.filterButtonActive]}
              onPress={() => setFilter(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[styles.filterText, active && styles.filterTextActive]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <InboxSkeleton />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(c) => c.id}
          refreshing={refreshing}
          onRefresh={onRefresh}
          contentContainerStyle={{ flexGrow: 1 }}
          ItemSeparatorComponent={Separator}
          ListEmptyComponent={
            error ? (
              <ErrorState message={error} onRetry={onRetry} />
            ) : filter === "hidden" ? (
              <EmptyState
                icon="eye-off-outline"
                title="No hidden conversations"
                message="Conversations you hide will appear here."
              />
            ) : filter !== "all" && items.length > 0 ? (
              <EmptyState
                icon="chatbubbles-outline"
                title={`No ${filter} conversations`}
                message="Try another Inbox filter."
              />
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

            const content = (
              <>
                <Avatar uri={other?.avatar_url} name={name} size={AVATAR} />

                <View style={styles.main}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {name}
                    </Text>

                    <View style={styles.roleBadge}>
                      <Text style={styles.roleBadgeText}>
                        {me === item.buyer_id ? "Buyer" : "Seller"}
                      </Text>
                    </View>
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
              </>
            );

            const openChat = () =>
              router.push({
                pathname: "/chat/[id]",
                params: { id: item.id },
              });

            if (filter === "hidden") {
              return (
                <View style={styles.hiddenRow}>
                  <Pressable
                    style={styles.hiddenContent}
                    onPress={openChat}
                    accessibilityRole="button"
                    accessibilityLabel={`Open hidden chat with ${name}`}
                  >
                    {content}
                  </Pressable>

                  <Pressable
                    style={styles.unhideButton}
                    onPress={() => onUnhide(item.id)}
                    disabled={isReadOnly}
                    accessibilityRole="button"
                    accessibilityLabel={`Unhide conversation with ${name}`}
                  >
                    <Text style={styles.unhideText}>Unhide</Text>
                  </Pressable>
                </View>
              );
            }

            return (
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  pressed && { opacity: 0.7 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Chat with ${name}${count > 0 ? `, ${count} unread` : ""}`}
                onPress={openChat}
                onLongPress={
                  !isReadOnly
                    ? () => {
                        Alert.alert(
                          "Conversation options",
                          `Manage conversation with ${name}`,
                          [
                            {
                              text: "Cancel",
                              style: "cancel",
                            },
                            {
                              text: "Hide",
                              onPress: () => confirmHide(item.id, name),
                            },
                            {
                              text: "Delete",
                              style: "destructive",
                              onPress: () => confirmDelete(item.id, name),
                            },
                          ],
                        );
                      }
                    : undefined
                }
                delayLongPress={500}
              >
                {content}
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
  filters: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },

  filterButton: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },

  filterButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },

  filterText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },

  filterTextActive: {
    color: theme.colors.white,
  },

  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },

  roleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.background,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },

  roleBadgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: theme.colors.textMuted,
  },
  hiddenRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    paddingRight: theme.spacing.lg,
    borderBottomWidth: theme.border.width,
    borderBottomColor: theme.colors.border,
  },

  hiddenContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
  },

  unhideButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primary,
  },

  unhideText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.white,
  },
});
