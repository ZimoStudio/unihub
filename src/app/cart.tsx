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
import { getOrCreateConversation, sendMessage } from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import { CartListing, CartRow, fetchCart } from "@/lib/saved";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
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

function ItemRow({
  title,
  price,
  image,
  unavailable,
  onRemove,
  isReadOnly,
}: {
  title: string;
  price?: number;
  image?: string;
  unavailable?: boolean;
  onRemove: () => void;
  isReadOnly: boolean;
}) {
  return (
    <View style={styles.item}>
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

  const load = useCallback(async () => {
    try {
      setRows(await fetchCart());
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

  const openSheet = (g: Group) => {
    if (isReadOnly) return;

    setTarget(g);
    setSheetOpen(true);
  };

  // Mesti melempar ralat jika gagal: ConfirmSheet memaparkannya
  const send = async () => {
    if (isReadOnly || !target || !me) return;
    const convId = await getOrCreateConversation(
      target.items[0].id,
      target.sellerId,
      me,
    );
    await sendMessage(convId, me, buildMessage(target));
    setSheetOpen(false);
    router.push({ pathname: "/chat/[id]", params: { id: convId } });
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
                </View>

                {g.items.map((it) => (
                  <ItemRow
                    key={it.id}
                    title={it.title}
                    price={it.price}
                    image={it.thumbnail_images?.[0] || it.images?.[0]}
                    onRemove={() => toggleCart(it.id)}
                    isReadOnly={isReadOnly}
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
});
