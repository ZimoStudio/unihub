import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { IconButton } from "@/components/IconButton";
import { PriceDisplay } from "@/components/PriceDisplay";
import { Skeleton } from "@/components/Skeleton";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { useSaved } from "@/context/SavedContext";
import {
  CodProposalItemInput,
  fetchCodOrderRequests,
  getOrCreateConversation,
  saveCodOrderRequest,
  sendMessage,
} from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import { CartListing, CartRow, fetchCart } from "@/lib/saved";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Group = {
  sellerId: string;
  seller: CartListing["seller"];
  items: CartListing[];
};

function buildMessage(g: Group) {
  const first = g.seller?.full_name?.split(" ")[0] ?? "there";
  return [
    `Hi ${first}, I'm interested in:`,
    ...g.items.map(
      (i) => `• ${i.title.slice(0, 60)} (RM ${Number(i.price).toFixed(2)})`,
    ),
    "Are they still available?",
  ].join("\n");
}

function SelectionControl({
  selected,
  onPress,
  label,
}: {
  selected: boolean;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      hitSlop={8}
      style={styles.checkbox}
    >
      <Ionicons
        name={selected ? "checkbox" : "square-outline"}
        size={23}
        color={selected ? theme.colors.primary : theme.colors.textMuted}
      />
    </Pressable>
  );
}

function ItemRow({
  title,
  price,
  image,
  unavailable,
  onRemove,
  isReadOnly,
  selected,
  onToggleSelect,
}: {
  title: string;
  price?: number;
  image?: string;
  unavailable?: boolean;
  onRemove: () => void;
  isReadOnly: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}) {
  return (
    <View style={styles.item}>
      {!unavailable && !isReadOnly && onToggleSelect && (
        <SelectionControl
          selected={!!selected}
          onPress={onToggleSelect}
          label={`Select ${title}`}
        />
      )}

      {image ? (
        <Image
          source={{ uri: image }}
          style={styles.thumb}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={image}
          allowDownscaling
        />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty]}>
          <Ionicons
            name="image-outline"
            size={20}
            color={theme.colors.disabled}
          />
        </View>
      )}

      <View style={styles.itemText}>
        <Text
          style={[styles.itemTitle, unavailable && styles.muted]}
          numberOfLines={2}
        >
          {title}
        </Text>
        {price !== undefined && <PriceDisplay value={price} decimals={2} />}
      </View>

      {!isReadOnly && (
        <IconButton
          icon="close"
          label="Remove from cart"
          size={40}
          onPress={onRemove}
        />
      )}
    </View>
  );
}

export default function Cart() {
  const router = useRouter();
  const { session, isReadOnly } = useAuth();
  const me = session?.user.id;
  const { cartIds, toggleCart } = useSaved();

  const [rows, setRows] = useState<CartRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<Group | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [codSheetOpen, setCodSheetOpen] = useState(false);
  const [codLoading, setCodLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchCart();
      setRows(data);

      const validIds = new Set(
        data.filter((row) => row.listing).map((row) => row.listing_id),
      );

      setSelectedIds((current) => current.filter((id) => validIds.has(id)));

      setError(null);
    } catch (e) {
      setError(getAuthErrorMessage(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const onRetry = () => {
    setLoading(true);
    load().finally(() => setLoading(false));
  };

  // Barang yang dibuang hilang serta-merta
  const live = rows.filter((r) => cartIds.has(r.listing_id));
  const available = live.filter((r) => r.listing);
  const unavailable = live.filter((r) => !r.listing);

  const groups = Object.values(
    available.reduce<Record<string, Group>>((acc, r) => {
      const l = r.listing!;
      (acc[l.seller_id] ??= {
        sellerId: l.seller_id,
        seller: l.seller,
        items: [],
      }).items.push(l);
      return acc;
    }, {}),
  );
  const total = available.reduce((sum, r) => sum + Number(r.listing!.price), 0);

  const selectedGroups = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => selectedIds.includes(item.id)),
    }))
    .filter((group) => group.items.length > 0);

  const selectedCount = selectedGroups.reduce(
    (sum, group) => sum + group.items.length,
    0,
  );

  const selectedTotal = selectedGroups.reduce(
    (sum, group) =>
      sum +
      group.items.reduce((subtotal, item) => subtotal + Number(item.price), 0),
    0,
  );

  const toggleSelected = (listingId: string) => {
    setSelectedIds((current) =>
      current.includes(listingId)
        ? current.filter((id) => id !== listingId)
        : [...current, listingId],
    );
  };

  const toggleSellerSelection = (group: Group) => {
    const allSelected = group.items.every((item) =>
      selectedIds.includes(item.id),
    );

    setSelectedIds((current) => {
      if (allSelected) {
        return current.filter(
          (id) => !group.items.some((item) => item.id === id),
        );
      }

      return [
        ...current,
        ...group.items
          .filter((item) => !current.includes(item.id))
          .map((item) => item.id),
      ];
    });
  };

  const openSheet = (g: Group) => {
    if (isReadOnly) return;

    setTarget(g);
    setSheetOpen(true);
  };

  // Mesti melempar ralat jika gagal: ConfirmSheet memaparkannya
  const send = async () => {
    if (isReadOnly || !target || !me) return;

    const [firstItem, ...otherItems] = target.items;
    if (!firstItem) return;

    const convId = await getOrCreateConversation(firstItem.id);

    for (const item of otherItems) {
      const itemConvId = await getOrCreateConversation(item.id);

      if (itemConvId !== convId) {
        throw new Error("Seller conversation mismatch.");
      }
    }

    await sendMessage(convId, me, buildMessage(target));

    setSheetOpen(false);
    router.push({
      pathname: "/chat/[id]",
      params: { id: convId },
    });
  };

  const sendCodProposals = async () => {
    if (isReadOnly || !me || codLoading || selectedGroups.length === 0) {
      return;
    }

    setCodLoading(true);

    const succeeded: string[] = [];
    const failed: string[] = [];

    try {
      for (const group of selectedGroups) {
        try {
          let conversationId: string | null = null;

          // Pastikan semua listing seller ini dikaitkan
          // dengan conversation yang sama.
          for (const item of group.items) {
            const id = await getOrCreateConversation(item.id);

            if (conversationId && conversationId !== id) {
              throw new Error("Seller conversation mismatch.");
            }

            conversationId = id;
          }

          if (!conversationId) {
            throw new Error("Could not create seller conversation.");
          }

          // Cari pending proposal buyer dalam conversation ini.
          const requests = await fetchCodOrderRequests(conversationId);

          const pendingRequest = requests.find(
            (request) =>
              request.status === "pending" && request.buyer_id === me,
          );

          // Kekalkan item proposal lama apabila auto-update.
          const mergedItems = new Map<string, number>();

          pendingRequest?.items.forEach((item) => {
            mergedItems.set(item.listing_id, item.quantity);
          });

          // Tambahkan item yang baru dipilih.
          group.items.forEach((item) => {
            if (!mergedItems.has(item.id)) {
              mergedItems.set(item.id, 1);
            }
          });

          const proposalItems: CodProposalItemInput[] = Array.from(
            mergedItems,
            ([listing_id, quantity]) => ({
              listing_id,
              quantity,
            }),
          );

          await saveCodOrderRequest(
            conversationId,
            proposalItems,
            pendingRequest?.id,
          );

          succeeded.push(group.seller?.full_name ?? "Seller");
        } catch (error) {
          failed.push(
            `${group.seller?.full_name ?? "Seller"}: ${getAuthErrorMessage(error)}`,
          );
        }
      }

      setCodSheetOpen(false);

      if (failed.length === 0) {
        Alert.alert(
          "COD proposals sent",
          `${succeeded.length} seller proposal(s) successfully sent or updated.`,
        );
      } else {
        Alert.alert(
          succeeded.length > 0
            ? "Some proposals were sent"
            : "Unable to send proposals",
          [
            succeeded.length > 0 ? `Successful: ${succeeded.join(", ")}` : "",
            ...failed,
          ]
            .filter(Boolean)
            .join("\n\n"),
        );
      }
    } finally {
      setCodLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.replace("/")}
          />
          <Text style={styles.title}>Cart</Text>
          {!loading && live.length > 0 && (
            <Text style={styles.count}>{live.length}</Text>
          )}
        </View>

        {loading ? (
          <>
            <Skeleton height={150} radius={theme.radius.md} />
            <Skeleton height={150} radius={theme.radius.md} />
          </>
        ) : error && live.length === 0 ? (
          <ErrorState message={error} onRetry={onRetry} />
        ) : live.length === 0 ? (
          <EmptyState
            icon="cart-outline"
            title="Your cart is empty"
            message="Add items you want to buy, then message the sellers."
            actionLabel="Browse listings"
            onAction={() => router.replace("/")}
          />
        ) : (
          <>
            {groups.map((g) => (
              <View key={g.sellerId} style={styles.group}>
                <View style={styles.sellerRow}>
                  <Avatar
                    uri={g.seller?.avatar_url}
                    name={g.seller?.full_name}
                    size={32}
                  />
                  <Text style={styles.sellerName} numberOfLines={1}>
                    {g.seller?.full_name ?? "Seller"}
                  </Text>
                  <Text style={styles.muted}>
                    {g.items.length} {g.items.length === 1 ? "item" : "items"}
                  </Text>

                  {!isReadOnly && (
                    <SelectionControl
                      selected={g.items.every((item) =>
                        selectedIds.includes(item.id),
                      )}
                      onPress={() => toggleSellerSelection(g)}
                      label={`Select all items from ${g.seller?.full_name ?? "seller"}`}
                    />
                  )}
                </View>

                {g.items.map((it) => (
                  <ItemRow
                    key={it.id}
                    title={it.title}
                    price={it.price}
                    image={it.thumbnail_images?.[0] || it.images?.[0]}
                    onRemove={() => {
                      toggleCart(it.id);
                      setSelectedIds((current) =>
                        current.filter((id) => id !== it.id),
                      );
                    }}
                    isReadOnly={isReadOnly}
                    selected={selectedIds.includes(it.id)}
                    onToggleSelect={() => toggleSelected(it.id)}
                  />
                ))}

                <View style={styles.groupFooter}>
                  <View>
                    <Text style={styles.muted}>Subtotal</Text>
                    <PriceDisplay
                      value={g.items.reduce((s, i) => s + Number(i.price), 0)}
                      decimals={2}
                    />
                  </View>
                  <View style={styles.groupAction}>
                    <Button
                      title="Message seller"
                      disabled={isReadOnly}
                      onPress={() => {
                        if (isReadOnly) return;
                        openSheet(g);
                      }}
                    />
                  </View>
                </View>
              </View>
            ))}

            {unavailable.length > 0 && (
              <View style={styles.group}>
                <Text style={styles.sellerName}>No longer available</Text>
                {unavailable.map((r) => (
                  <ItemRow
                    key={r.listing_id}
                    title="This item was sold or removed"
                    unavailable
                    onRemove={() => toggleCart(r.listing_id)}
                    isReadOnly={isReadOnly}
                  />
                ))}
              </View>
            )}

            {available.length > 0 && (
              <View style={styles.summary}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>
                    Total ({available.length}{" "}
                    {available.length === 1 ? "item" : "items"})
                  </Text>
                  <PriceDisplay value={total} decimals={2} size="lg" />
                </View>
                <Text style={styles.note}>
                  Payment and meeting place are arranged directly with each
                  seller in chat.
                </Text>
              </View>
            )}
            {!isReadOnly && (
              <View style={styles.codSection}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>
                    Selected ({selectedCount} items)
                  </Text>
                  <PriceDisplay value={selectedTotal} decimals={2} size="lg" />
                </View>

                <Button
                  title={
                    codLoading
                      ? "Sending proposals..."
                      : `Send COD Proposal (${selectedCount})`
                  }
                  disabled={selectedCount === 0 || codLoading}
                  onPress={() => setCodSheetOpen(true)}
                />

                <Text style={styles.note}>
                  Separate COD proposals will be sent to each selected seller.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      <ConfirmSheet
        visible={sheetOpen && !isReadOnly}
        onClose={() => setSheetOpen(false)}
        title="Message seller"
        icon="chatbubble-ellipses-outline"
        heading={`Message ${target?.seller?.full_name ?? "the seller"}?`}
        message="We'll open a chat and send this message for you:"
        confirmLabel="Send message"
        onConfirm={send}
      >
        {target && (
          <View style={styles.preview}>
            <Text style={styles.previewText}>{buildMessage(target)}</Text>
          </View>
        )}
      </ConfirmSheet>
      <ConfirmSheet
        visible={codSheetOpen && !isReadOnly}
        onClose={() => {
          if (!codLoading) setCodSheetOpen(false);
        }}
        title="COD Proposal"
        icon="cart-outline"
        heading="Send COD proposals?"
        message="Your selected items will be grouped into separate proposals for each seller. Existing pending proposals will be updated automatically."
        confirmLabel={codLoading ? "Sending..." : "Send proposals"}
        onConfirm={sendCodProposals}
      >
        <View style={styles.preview}>
          {selectedGroups.map((group) => (
            <View key={group.sellerId} style={{ gap: theme.spacing.xs }}>
              <Text style={styles.previewText}>
                {group.seller?.full_name ?? "Seller"} — {group.items.length}{" "}
                item(s)
              </Text>

              {group.items.map((item) => (
                <Text key={item.id} style={styles.note}>
                  • {item.title}
                </Text>
              ))}
            </View>
          ))}

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Selected total</Text>
            <PriceDisplay value={selectedTotal} decimals={2} />
          </View>
        </View>
      </ConfirmSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
  },
  header: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  count: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
  },
  group: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  sellerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  sellerName: {
    flex: 1,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  muted: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  item: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.placeholder,
  },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  itemText: { flex: 1, gap: 2 },
  itemTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  groupFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  groupAction: { flex: 1, maxWidth: 190 },
  summary: {
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  note: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 20,
    color: theme.colors.textMuted,
  },
  preview: {
    alignSelf: "stretch",
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
  },
  previewText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 20,
    color: theme.colors.text,
  },
  checkbox: {
    width: 28,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  codSection: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
});
