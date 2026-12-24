import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/IconButton";
import { PriceDisplay } from "@/components/PriceDisplay";
import { SafetyMenu } from "@/components/SafetyMenu";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
  CodTransaction,
  confirmCodHandover,
  confirmCodReceipt,
  ConversationSummary,
  createCodTransaction,
  fetchCodTransactions,
  fetchConversation,
  fetchMessages,
  markConversationRead,
  Message,
  sendImageMessage,
  sendMessage,
  submitTransactionReport,
  TransactionReportCategory,
} from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  createChatImageSignedUrl,
  deleteChatImage,
  uploadChatImage,
} from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-MY", {
    hour: "numeric",
    minute: "2-digit",
  });

async function hydrateMessage(message: Message): Promise<Message> {
  if (!message.image_path) return message;

  try {
    const imageUrl = await createChatImageSignedUrl(message.image_path);
    return { ...message, image_url: imageUrl };
  } catch {
    return { ...message, image_url: null };
  }
}

const SCREEN = Dimensions.get("window");

function ZoomableImage({ uri, onClose }: { uri: string; onClose: () => void }) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = Math.min(5, Math.max(1, savedScale.value * event.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;

      if (scale.value <= 1) {
        translateX.value = 0;
        translateY.value = 0;
        savedX.value = 0;
        savedY.value = 0;
      }
    });

  const pan = Gesture.Pan()
    .onUpdate((event) => {
      if (scale.value > 1) {
        translateX.value = savedX.value + event.translationX;
        translateY.value = savedY.value + event.translationY;
      }
    })
    .onEnd(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1) {
        scale.value = 1;
        savedScale.value = 1;
        translateX.value = 0;
        translateY.value = 0;
        savedX.value = 0;
        savedY.value = 0;
      } else {
        scale.value = 2;
        savedScale.value = 2;
      }
    });

  const gestures = Gesture.Simultaneous(pinch, pan, doubleTap);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.viewer}>
        <Pressable
          style={styles.viewerClose}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close image"
        >
          <Ionicons name="close" size={30} color="#FFFFFF" />
        </Pressable>

        <GestureDetector gesture={gestures}>
          <View style={styles.zoomArea}>
            <Animated.View style={[styles.zoomImageWrap, animatedStyle]}>
              <Image
                source={{ uri }}
                style={styles.fullImage}
                contentFit="contain"
              />
            </Animated.View>
          </View>
        </GestureDetector>

        <Text style={styles.zoomHint}>Pinch to zoom · Double tap to zoom</Text>
      </GestureHandlerRootView>
    </Modal>
  );
}

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, isReadOnly } = useAuth();
  const me = session?.user.id;

  const [conv, setConv] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<CodTransaction[]>([]);
  const [reportTransactionId, setReportTransactionId] = useState<string | null>(
    null,
  );
  const [codLoading, setCodLoading] = useState(false);
  const [reportModal, setReportModal] = useState(false);
  const [reportCategory, setReportCategory] =
    useState<TransactionReportCategory>("other");
  const [reportDetails, setReportDetails] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const messagesRef = useRef(messages);
  const listingDeleted = !!conv?.listing?.deleted_at;

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/inbox");

  useEffect(() => {
    if (!id) return;

    let active = true;

    Promise.all([fetchConversation(id), fetchMessages(id)])
      .then(async ([c, m]) => {
        const hydrated = await Promise.all(m.map(hydrateMessage));

        if (!active) return;

        setConv(c);
        const cod = await fetchCodTransactions(id);

        if (!active) return;

        setTransactions(cod);
        setMessages(hydrated);
        if (!isReadOnly) {
          markConversationRead(id);
        }
      })
      .catch((e) => {
        if (!active) return;
        toast.error(getAuthErrorMessage(e));
        goBack();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isReadOnly]);

  // Refresh signed URL supaya gambar kekal boleh dilihat.
  useEffect(() => {
    if (!id) return;

    let active = true;
    let refreshing = false;

    const refreshImageUrls = async () => {
      if (refreshing) return;

      const imageMessages = messagesRef.current.filter(
        (message) => message.image_path,
      );

      if (!imageMessages.length) return;

      refreshing = true;

      try {
        const refreshed = await Promise.all(imageMessages.map(hydrateMessage));

        if (!active) return;

        const refreshedById = new Map(
          refreshed.map((message) => [message.id, message]),
        );

        setMessages((current) =>
          current.map((message) => refreshedById.get(message.id) ?? message),
        );
      } finally {
        refreshing = false;
      }
    };

    // Refresh setiap 50 minit.
    const interval = setInterval(
      () => {
        void refreshImageUrls();
      },
      50 * 60 * 1000,
    );

    // Refresh apabila pengguna kembali ke aplikasi.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshImageUrls();
      }
    });

    return () => {
      active = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, [id, isReadOnly]);

  // Mesej baru masuk secara realtime.
  useEffect(() => {
    if (!id) return;

    let active = true;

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
          const incoming = payload.new as Message;

          void (async () => {
            const m = await hydrateMessage(incoming);

            if (!active) return;

            setMessages((prev) =>
              prev.some((x) => x.id === m.id) ? prev : [m, ...prev],
            );

            if (m.sender_id !== me) {
              if (!isReadOnly) {
                markConversationRead(id);
              }
            }
          })();
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [id, me]);

  const onSend = async () => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }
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

  // Pilih dan hantar gambar.
  const onPickImage = async () => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }
    if (!me || !id || sending) return;

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        toast.error("Please allow photo library access to send images.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
      });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      setSending(true);

      let uploadedPath: string | null = null;

      try {
        uploadedPath = await uploadChatImage(result.assets[0].uri, id, me);

        const message = await sendImageMessage(id, me, uploadedPath);
        const hydrated = await hydrateMessage(message);

        setMessages((prev) =>
          prev.some((x) => x.id === hydrated.id) ? prev : [hydrated, ...prev],
        );
      } catch (e) {
        // Bersihkan fail jika upload berjaya tetapi insert mesej gagal.
        if (uploadedPath) {
          try {
            await deleteChatImage(uploadedPath);
          } catch {
            // Jangan gantikan ralat asal dengan ralat cleanup.
          }
        }

        throw e;
      }
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const refreshCodTransactions = async () => {
    if (!id) return;

    try {
      const result = await fetchCodTransactions(id);
      setTransactions(result);
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  const onCreateCod = async () => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }
    if (!id || codLoading || listingDeleted) return;

    setCodLoading(true);
    try {
      await createCodTransaction(id);
      await refreshCodTransactions();
      toast.success("COD transaction created");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setCodLoading(false);
    }
  };

  const onConfirmCod = async (transaction: CodTransaction) => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }
    if (codLoading) return;

    setCodLoading(true);
    try {
      if (me === transaction.seller_id) {
        await confirmCodHandover(transaction.id);
      } else if (me === transaction.buyer_id) {
        await confirmCodReceipt(transaction.id);
      }

      await refreshCodTransactions();
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setCodLoading(false);
    }
  };

  const onSubmitReport = async () => {
    if (!reportTransactionId || reportLoading) return;

    const details = reportDetails.trim();

    if (details.length < 1) {
      toast.error("Please describe the problem.");
      return;
    }

    setReportLoading(true);

    try {
      await submitTransactionReport(
        reportTransactionId,
        reportCategory,
        details,
      );

      setReportSubmitted(true);
      setReportDetails("");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setReportLoading(false);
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
        <View>
          <Pressable
            style={[styles.listing, listingDeleted && { opacity: 0.65 }]}
            disabled={listingDeleted}
            accessibilityRole="button"
            accessibilityLabel={
              listingDeleted ? "Listing deleted" : "Open listing"
            }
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
              {listingDeleted && (
                <Text style={styles.deletedListingText}>Listing deleted</Text>
              )}
            </View>

            {!listingDeleted && (
              <Ionicons
                name="chevron-forward"
                size={18}
                color={theme.colors.disabled}
              />
            )}
          </Pressable>
        </View>
      )}

      {conv.listing && (
        <View style={styles.codPanel}>
          <Text style={styles.codTitle}>Cash on Delivery</Text>

          {me === conv.seller_id && !listingDeleted && (
            <Pressable
              style={styles.codButton}
              onPress={onCreateCod}
              disabled={codLoading || isReadOnly}
            >
              <Text style={styles.codButtonText}>
                {codLoading ? "Please wait..." : "Start New COD Transaction"}
              </Text>
            </Pressable>
          )}

          {transactions.length === 0 ? (
            <Text style={styles.codDescription}>
              {listingDeleted
                ? "This listing has been deleted. A new COD transaction cannot be started."
                : me === conv.seller_id
                  ? "Start a COD transaction when you are ready to hand over the item."
                  : "Waiting for seller to start a COD transaction."}
            </Text>
          ) : (
            transactions.map((transaction, index) => {
              const isSeller = me === transaction.seller_id;
              const confirmed = isSeller
                ? !!transaction.seller_confirmed_at
                : !!transaction.buyer_confirmed_at;

              const canConfirm = transaction.status === "pending" && !confirmed;

              return (
                <View key={transaction.id} style={styles.codTransaction}>
                  <Text style={styles.codDescription}>
                    Purchase #{transactions.length - index}
                  </Text>

                  <Text style={styles.codDescription}>
                    Quantity: {transaction.quantity}
                  </Text>

                  <Text style={styles.codDescription}>
                    Seller:{" "}
                    {transaction.seller_confirmed_at ? "Confirmed" : "Waiting"}
                  </Text>

                  <Text style={styles.codDescription}>
                    Buyer:{" "}
                    {transaction.buyer_confirmed_at ? "Confirmed" : "Waiting"}
                  </Text>

                  {transaction.status === "completed" ? (
                    <Text style={styles.codCompleted}>
                      Transaction completed
                    </Text>
                  ) : transaction.status === "needs_review" ? (
                    <Text style={styles.codDescription}>
                      This transaction is under review. Please wait for the
                      moderation team.
                    </Text>
                  ) : transaction.status === "disputed" ? (
                    <Text style={styles.codDescription}>
                      This transaction is disputed.
                    </Text>
                  ) : transaction.status === "expired" ? (
                    <Text style={styles.codDescription}>
                      This transaction has expired.
                    </Text>
                  ) : (
                    <Pressable
                      style={styles.codButton}
                      onPress={() => onConfirmCod(transaction)}
                      disabled={
                        isReadOnly ||
                        codLoading ||
                        (me === transaction.seller_id &&
                          !!transaction.seller_confirmed_at) ||
                        (me === transaction.buyer_id &&
                          !!transaction.buyer_confirmed_at)
                      }
                    >
                      <Text style={styles.codButtonText}>
                        {codLoading
                          ? "Please wait..."
                          : me === transaction.seller_id
                            ? transaction.seller_confirmed_at
                              ? "Handover Confirmed"
                              : "Confirm Handover"
                            : transaction.buyer_confirmed_at
                              ? "Receipt Confirmed"
                              : "Confirm Received"}
                      </Text>
                    </Pressable>
                  )}

                  {transaction.status === "pending" && (
                    <Pressable
                      style={styles.reportButton}
                      onPress={() => {
                        setReportTransactionId(transaction.id);
                        setReportCategory("other");
                        setReportDetails("");
                        setReportSubmitted(false);
                        setReportModal(true);
                      }}
                    >
                      <Ionicons name="flag-outline" size={17} color="#C0392B" />
                      <Text style={styles.reportButtonText}>
                        Report Transaction
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })
          )}
        </View>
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
            const showBody = item.body && item.body !== "[Photo]";

            return (
              <View
                style={[styles.bubbleWrap, mine ? styles.right : styles.left]}
              >
                <View
                  style={[
                    styles.bubble,
                    mine ? styles.mine : styles.theirs,
                    item.image_url && styles.imageBubble,
                  ]}
                >
                  {item.image_url && (
                    <Pressable
                      onPress={() => setSelectedImage(item.image_url!)}
                      accessibilityRole="button"
                      accessibilityLabel="View full image"
                    >
                      <Image
                        source={{ uri: item.image_url }}
                        style={styles.messageImage}
                        contentFit="contain"
                        transition={150}
                      />
                    </Pressable>
                  )}

                  {item.image_path && !item.image_url && (
                    <View style={styles.imageUnavailable}>
                      <Ionicons
                        name="image-outline"
                        size={24}
                        color={theme.colors.disabled}
                      />
                      <Text style={styles.imageUnavailableText}>
                        Image unavailable
                      </Text>
                    </View>
                  )}

                  {showBody && (
                    <Text
                      style={[
                        styles.body,
                        mine && { color: theme.colors.white },
                      ]}
                    >
                      {item.body}
                    </Text>
                  )}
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
          {isReadOnly ? (
            <Text style={styles.codDescription}>
              Your account is in read-only mode. You can view messages but
              cannot send messages or images.
            </Text>
          ) : (
            <>
              <Pressable
                onPress={onPickImage}
                disabled={sending}
                accessibilityRole="button"
                accessibilityLabel="Send image"
                style={styles.attach}
              >
                {sending ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                  />
                ) : (
                  <Ionicons
                    name="image-outline"
                    size={24}
                    color={theme.colors.primary}
                  />
                )}
              </Pressable>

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
            </>
          )}
        </View>
      </KeyboardAvoidingView>
      {selectedImage && (
        <ZoomableImage
          uri={selectedImage}
          onClose={() => setSelectedImage(null)}
        />
      )}
      <Modal
        visible={reportModal}
        transparent
        animationType="slide"
        onRequestClose={() => setReportModal(false)}
      >
        <View style={styles.reportOverlay}>
          <View style={styles.reportCard}>
            <View style={styles.reportHeader}>
              <Text style={styles.reportTitle}>Report Transaction</Text>

              <Pressable onPress={() => setReportModal(false)}>
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </Pressable>
            </View>

            {reportSubmitted ? (
              <>
                <Ionicons
                  name="checkmark-circle"
                  size={48}
                  color={theme.colors.primary}
                />

                <Text style={styles.reportSuccess}>
                  Report submitted successfully.
                </Text>

                <Text style={styles.reportDescription}>
                  Our moderation team can review your report.
                </Text>

                <Pressable
                  style={styles.codButton}
                  onPress={() => setReportModal(false)}
                >
                  <Text style={styles.codButtonText}>Close</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.reportDescription}>
                  Select the problem category:
                </Text>

                {(
                  [
                    ["payment", "Payment"],
                    ["handover", "Item handover"],
                    ["item", "Item condition"],
                    ["communication", "Communication"],
                    ["other", "Other"],
                  ] as [TransactionReportCategory, string][]
                ).map(([value, label]) => (
                  <Pressable
                    key={value}
                    style={[
                      styles.reportCategory,
                      reportCategory === value && styles.reportCategoryActive,
                    ]}
                    onPress={() => setReportCategory(value)}
                  >
                    <Ionicons
                      name={
                        reportCategory === value
                          ? "radio-button-on"
                          : "radio-button-off"
                      }
                      size={19}
                      color={theme.colors.primary}
                    />
                    <Text style={styles.reportCategoryText}>{label}</Text>
                  </Pressable>
                ))}

                <Text style={styles.reportDescription}>
                  Describe what happened:
                </Text>

                <TextInput
                  value={reportDetails}
                  onChangeText={setReportDetails}
                  placeholder="Explain the problem..."
                  placeholderTextColor={theme.colors.disabled}
                  multiline
                  maxLength={2000}
                  style={styles.reportInput}
                  textAlignVertical="top"
                />

                <Text style={styles.reportCounter}>
                  {reportDetails.length}/2000
                </Text>

                <Pressable
                  style={[styles.codButton, reportLoading && { opacity: 0.6 }]}
                  onPress={onSubmitReport}
                  disabled={reportLoading}
                >
                  {reportLoading ? (
                    <ActivityIndicator color={theme.colors.white} />
                  ) : (
                    <Text style={styles.codButtonText}>Submit Report</Text>
                  )}
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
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
  thumbEmpty: {
    alignItems: "center",
    justifyContent: "center",
  },
  listingText: {
    flex: 1,
    gap: 2,
  },
  listingTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  list: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  empty: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    paddingVertical: 40,
  },
  bubbleWrap: {
    maxWidth: "82%",
    gap: 3,
  },
  left: {
    alignSelf: "flex-start",
  },
  right: {
    alignSelf: "flex-end",
    alignItems: "flex-end",
  },
  bubble: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    borderRadius: theme.radius.lg,
  },
  imageBubble: {
    padding: 5,
    overflow: "hidden",
  },
  mine: {
    backgroundColor: theme.colors.primary,
    borderBottomRightRadius: 4,
  },
  theirs: {
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderBottomLeftRadius: 4,
  },
  chatImage: {
    width: 220,
    height: 220,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.placeholder,
  },
  imageUnavailable: {
    width: 220,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  imageUnavailableText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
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
  attach: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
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
  sendActive: {
    backgroundColor: theme.colors.primary,
  },
  messageImage: {
    width: 240,
    height: 320,
    borderRadius: 12,
    backgroundColor: "#000000",
  },
  viewer: {
    flex: 1,
    backgroundColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
  },

  viewerClose: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(60,60,60,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },

  zoomArea: {
    width: SCREEN.width,
    height: SCREEN.height,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },

  zoomImageWrap: {
    width: SCREEN.width,
    height: SCREEN.height,
  },

  fullImage: {
    width: "100%",
    height: "100%",
  },

  zoomHint: {
    position: "absolute",
    bottom: 35,
    color: "#FFFFFF",
    fontSize: 13,
    opacity: 0.7,
  },
  codPanel: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: theme.border.width,
    borderBottomColor: theme.colors.border,
    gap: 8,
  },
  codTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  codDescription: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  codButton: {
    backgroundColor: theme.colors.primary,
    padding: 12,
    borderRadius: theme.radius.md,
    alignItems: "center",
  },
  codButtonText: {
    color: theme.colors.white,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
  },
  codCompleted: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
  reportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    padding: 10,
    borderWidth: 1,
    borderColor: "#C0392B",
    borderRadius: theme.radius.md,
    marginTop: 4,
  },

  reportButtonText: {
    color: "#C0392B",
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
  },

  reportOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    padding: 20,
  },

  reportCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: 20,
    gap: 12,
    maxHeight: "90%",
  },

  reportHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  reportTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },

  reportDescription: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },

  reportCategory: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
  },

  reportCategoryActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.background,
  },

  reportCategoryText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },

  reportInput: {
    minHeight: 110,
    maxHeight: 180,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },

  reportCounter: {
    textAlign: "right",
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },

  reportSuccess: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
    textAlign: "center",
  },
  codTransaction: {
    gap: 8,
    paddingTop: 12,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  deletedListingText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: "#DC2626",
  },
});
