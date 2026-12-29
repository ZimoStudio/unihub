import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/IconButton";
import { PriceDisplay } from "@/components/PriceDisplay";
import { SafetyMenu } from "@/components/SafetyMenu";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
  acceptCodOrderRequest,
  cancelCodOrderRequest,
  CodOrderRequest,
  CodTransaction,
  CodTransactionHandover,
  CodTransactionHandoverProof,
  CodTransactionItem,
  confirmCodHandover,
  confirmCodReceipt,
  ConversationListing,
  ConversationSummary,
  deleteCodTransactionHandoverProof,
  deleteMessage,
  fetchCodOrderRequests,
  fetchCodTransactionHandover,
  fetchCodTransactionHandoverProof,
  fetchCodTransactionItems,
  fetchCodTransactions,
  fetchConversation,
  fetchConversationListings,
  fetchMessages,
  markConversationRead,
  Message,
  rejectCodOrderRequest,
  replaceCodTransactionHandoverProof,
  saveCodTransactionHandoverProof,
  sendImageMessage,
  sendMessage,
  submitTransactionReport,
  TransactionReportCategory,
} from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  createChatImageSignedUrl,
  createCodHandoverProofSignedUrl,
  deleteChatImage,
  deleteCodHandoverProof,
  uploadChatImage,
  uploadCodHandoverProof,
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
  Alert,
  AppState,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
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
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { runOnJS } from "react-native-worklets";

const SCREEN = Dimensions.get("window");

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-MY", {
    hour: "numeric",
    minute: "2-digit",
  });

async function hydrateMessage(message: Message): Promise<Message> {
  if (!message.image_path || message.deleted_at) {
    return { ...message, image_url: null };
  }

  try {
    const imageUrl = await createChatImageSignedUrl(message.image_path);
    return { ...message, image_url: imageUrl };
  } catch {
    return { ...message, image_url: null };
  }
}

function ProductInquiryCard({
  listing,
}: {
  listing: ConversationListing | undefined;
}) {
  if (!listing) {
    return (
      <View style={styles.inquiryCard}>
        <Text style={styles.inquiryLabel}>PRODUCT INQUIRY</Text>
        <Text style={styles.inquiryUnavailable}>Listing unavailable</Text>
      </View>
    );
  }

  const image = listing.images?.[0];

  return (
    <View style={styles.inquiryCard}>
      <View style={styles.inquiryLabelRow}>
        <Ionicons
          name="pricetag-outline"
          size={14}
          color={theme.colors.primary}
        />
        <Text style={styles.inquiryLabel}>PRODUCT INQUIRY</Text>
      </View>

      <View style={styles.inquiryContent}>
        {image ? (
          <Image
            source={{ uri: image }}
            style={styles.inquiryImage}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.inquiryImage, styles.inquiryImageEmpty]}>
            <Ionicons
              name="image-outline"
              size={22}
              color={theme.colors.disabled}
            />
          </View>
        )}

        <View style={styles.inquiryInfo}>
          <Text style={styles.inquiryTitle} numberOfLines={2}>
            {listing.title}
          </Text>
          <PriceDisplay value={listing.price} size="sm" />
          {listing.deleted_at ? (
            <Text style={styles.inquiryUnavailable}>Listing unavailable</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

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
  const [sellerBorderUri, setSellerBorderUri] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const [transactions, setTransactions] = useState<CodTransaction[]>([]);
  const [conversationListings, setConversationListings] = useState<
    ConversationListing[]
  >([]);
  const [codRequests, setCodRequests] = useState<CodOrderRequest[]>([]);
  const [transactionItems, setTransactionItems] = useState<
    Record<string, CodTransactionItem[]>
  >({});
  const [transactionHandovers, setTransactionHandovers] = useState<
    Record<string, CodTransactionHandover | null>
  >({});
  const [codModalVisible, setCodModalVisible] = useState(false);
  const [transactionProofs, setTransactionProofs] = useState<
    Record<
      string,
      { proof: CodTransactionHandoverProof; imageUrl: string } | null
    >
  >({});
  const [selectedCompletedTransaction, setSelectedCompletedTransaction] =
    useState<CodTransaction | null>(null);
  const codSheetTranslateY = useSharedValue(0);

  const [hasUnreadCodNotifications, setHasUnreadCodNotifications] =
    useState(false);

  const closeCodModal = () => {
    codSheetTranslateY.set(0);
    setCodModalVisible(false);
  };

  const codDragGesture = Gesture.Pan()
    .activeOffsetY(8)
    .failOffsetX([-15, 15])
    .onUpdate((event) => {
      codSheetTranslateY.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      if (event.translationY > 100 || event.velocityY > 900) {
        codSheetTranslateY.value = withTiming(
          SCREEN.height,
          { duration: 180 },
          (finished) => {
            if (finished) {
              runOnJS(setCodModalVisible)(false);
            }
          },
        );
      } else {
        codSheetTranslateY.value = withSpring(0);
      }
    });

  const codSheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: codSheetTranslateY.value }],
  }));
  const [codLoading, setCodLoading] = useState(false);

  const [reportTransactionId, setReportTransactionId] = useState<string | null>(
    null,
  );
  const [reportModal, setReportModal] = useState(false);
  const [reportCategory, setReportCategory] =
    useState<TransactionReportCategory>("other");
  const [reportDetails, setReportDetails] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const messagesRef = useRef(messages);

  const refreshCodTransactionsRef = useRef<() => Promise<void>>(async () => {});

  const refreshCodTransactionProofs = async (cod: CodTransaction[]) => {
    const results = await Promise.all(
      cod.map(async (transaction) => {
        try {
          const proof = await fetchCodTransactionHandoverProof(transaction.id);

          if (!proof) {
            return [transaction.id, null] as const;
          }

          const imageUrl = await createCodHandoverProofSignedUrl(
            proof.storage_path,
          );

          return [transaction.id, { proof, imageUrl }] as const;
        } catch (error) {
          console.error("COD proof loading error:", error);
          return [transaction.id, null] as const;
        }
      }),
    );

    setTransactionProofs(Object.fromEntries(results));
  };
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (!me) return;

    let active = true;

    const refreshUnreadCodNotifications = async () => {
      const { count, error } = await supabase
        .from("cod_notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);

      if (error) {
        console.error("COD notification badge error:", error);
        return;
      }

      if (active) {
        setHasUnreadCodNotifications((count ?? 0) > 0);
      }
    };

    void refreshUnreadCodNotifications();

    const channel = supabase
      .channel(`cod-notifications-${me}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "cod_notifications",
          filter: `user_id=eq.${me}`,
        },
        () => {
          if (active) {
            void refreshUnreadCodNotifications();
          }
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [me]);

  const openCodReceipt = async () => {
    codSheetTranslateY.set(0);
    setCodModalVisible(true);

    if (!me || !hasUnreadCodNotifications) return;

    const { error } = await supabase
      .from("cod_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", me)
      .is("read_at", null);

    if (error) {
      console.error("Mark COD notifications as read error:", error);
      toast.error("Unable to update receipt notifications.");
      return;
    }

    setHasUnreadCodNotifications(false);
  };

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/inbox");

  // Load conversation, messages, listings and COD data.
  useEffect(() => {
    if (!id) return;

    let active = true;

    const load = async () => {
      try {
        const [c, m, listings] = await Promise.all([
          fetchConversation(id),
          fetchMessages(id),
          fetchConversationListings(id),
        ]);

        const hydrated = await Promise.all(m.map(hydrateMessage));

        if (!active) return;

        setConv(c);
        setMessages(hydrated);
        setConversationListings(listings);

        setConv(c);
        setMessages(hydrated);
        setConversationListings(listings);

        let borderUri: string | null = null;

        // Only show the seller border when the current user is the buyer.
        if (me === c.buyer_id) {
          const { data: equippedBorder, error: equippedError } = await supabase
            .from("user_avatar_border_equipped")
            .select("border_id")
            .eq("user_id", c.seller_id)
            .eq("category", "seller")
            .maybeSingle();

          if (equippedError) throw equippedError;

          if (equippedBorder?.border_id) {
            const { data: border, error: borderError } = await supabase
              .from("avatar_borders")
              .select("image_url")
              .eq("id", equippedBorder.border_id)
              .maybeSingle();

            if (borderError) throw borderError;

            borderUri = border?.image_url ?? null;
          }
        }

        if (!active) return;

        setSellerBorderUri(borderUri);

        const [cod, requests] = await Promise.all([
          fetchCodTransactions(id),
          fetchCodOrderRequests(id),
        ]);

        if (!active) return;

        setTransactions(cod);
        await refreshCodTransactionProofs(cod);
        setCodRequests(requests);

        const itemResults = await Promise.all(
          cod.map(async (transaction) => {
            try {
              const items = await fetchCodTransactionItems(transaction.id);
              return [transaction.id, items] as const;
            } catch {
              return [transaction.id, []] as const;
            }
          }),
        );

        if (!active) return;

        setTransactionItems(Object.fromEntries(itemResults));

        const handoverResults = await Promise.all(
          cod.map(async (transaction) => {
            try {
              const handover = await fetchCodTransactionHandover(
                transaction.id,
              );
              return [transaction.id, handover] as const;
            } catch {
              return [transaction.id, null] as const;
            }
          }),
        );

        if (!active) return;

        setTransactionHandovers(Object.fromEntries(handoverResults));

        if (!isReadOnly) {
          void markConversationRead(id);
        }
      } catch (error) {
        if (!active) return;
        toast.error(getAuthErrorMessage(error));
        goBack();
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [id, isReadOnly]);

  // Refresh signed image URLs.
  useEffect(() => {
    if (!id) return;

    let active = true;
    let refreshing = false;

    const refreshImageUrls = async () => {
      if (refreshing) return;

      const imageMessages = messagesRef.current.filter(
        (message) => message.image_path && !message.deleted_at,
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

    const interval = setInterval(() => void refreshImageUrls(), 50 * 60 * 1000);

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
  }, [id]);

  // Realtime messages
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
            const hydrated = await hydrateMessage(incoming);

            if (!active) return;

            setMessages((previous) =>
              previous.some((item) => item.id === hydrated.id)
                ? previous
                : [hydrated, ...previous],
            );

            if (hydrated.sender_id !== me && !isReadOnly) {
              void markConversationRead(id);
            }
          })();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          const updated = payload.new as Message;

          setMessages((previous) =>
            previous.map((item) =>
              item.id === updated.id
                ? {
                    ...item,
                    ...updated,
                    image_url: updated.deleted_at ? null : item.image_url,
                  }
                : item,
            ),
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "transactions",
          filter: `conversation_id=eq.${id}`,
        },
        () => {
          if (!active) return;

          void refreshCodTransactionsRef.current().catch((error) => {
            console.error("COD Realtime refresh error:", error);
          });
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [id, me, isReadOnly]);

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
      const message = await sendMessage(id, me, body);

      setMessages((previous) =>
        previous.some((item) => item.id === message.id)
          ? previous
          : [message, ...previous],
      );
    } catch (error) {
      setText(body);
      toast.error(getAuthErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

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

        setMessages((previous) =>
          previous.some((item) => item.id === hydrated.id)
            ? previous
            : [hydrated, ...previous],
        );
      } catch (error) {
        if (uploadedPath) {
          try {
            await deleteChatImage(uploadedPath);
          } catch {
            // Preserve the original error.
          }
        }

        throw error;
      }
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const refreshCodTransactions = async () => {
    if (!id) return;

    const [cod, requests] = await Promise.all([
      fetchCodTransactions(id),
      fetchCodOrderRequests(id),
    ]);

    setTransactions(cod);
    await refreshCodTransactionProofs(cod);
    setCodRequests(requests);

    const itemResults = await Promise.all(
      cod.map(async (transaction) => {
        try {
          const items = await fetchCodTransactionItems(transaction.id);
          return [transaction.id, items] as const;
        } catch {
          return [transaction.id, []] as const;
        }
      }),
    );

    setTransactionItems(Object.fromEntries(itemResults));

    const handoverResults = await Promise.all(
      cod.map(async (transaction) => {
        try {
          const handover = await fetchCodTransactionHandover(transaction.id);
          return [transaction.id, handover] as const;
        } catch {
          return [transaction.id, null] as const;
        }
      }),
    );

    setTransactionHandovers(Object.fromEntries(handoverResults));
  };

  useEffect(() => {
    refreshCodTransactionsRef.current = refreshCodTransactions;
  }, [refreshCodTransactions]);

  const onPickCodHandoverProof = async (transaction: CodTransaction) => {
    if (
      isReadOnly ||
      codLoading ||
      !me ||
      me !== transaction.seller_id ||
      transaction.status !== "pending" ||
      transaction.seller_confirmed_at ||
      transaction.buyer_confirmed_at
    ) {
      return;
    }

    const existingProof = transactionProofs[transaction.id]?.proof ?? null;

    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Camera Permission",
          "Please allow camera access to capture handover proof.",
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      setCodLoading(true);

      let newPath: string | null = null;
      let replacementSaved = false;

      try {
        newPath = await uploadCodHandoverProof(
          result.assets[0].uri,
          transaction.id,
          me,
        );

        if (existingProof) {
          await replaceCodTransactionHandoverProof(transaction.id, me, newPath);

          replacementSaved = true;

          // Remove the old image only after the new proof is saved.
          try {
            await deleteCodHandoverProof(existingProof.storage_path);
          } catch (cleanupError) {
            console.error("Old COD proof cleanup error:", cleanupError);
          }

          toast.success("Handover proof replaced.");
        } else {
          await saveCodTransactionHandoverProof(transaction.id, me, newPath);

          replacementSaved = true;
          toast.success("Handover proof uploaded.");
        }

        await refreshCodTransactionProofs(transactions);
      } catch (error) {
        // Keep the existing proof if replacement failed.
        if (newPath && !replacementSaved) {
          try {
            await deleteCodHandoverProof(newPath);
          } catch (cleanupError) {
            console.error("New COD proof cleanup error:", cleanupError);
          }
        }

        throw error;
      }
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setCodLoading(false);
    }
  };

  const onDeleteCodHandoverProof = (transaction: CodTransaction) => {
    if (
      isReadOnly ||
      codLoading ||
      !me ||
      me !== transaction.seller_id ||
      transaction.status !== "pending" ||
      transaction.seller_confirmed_at ||
      transaction.buyer_confirmed_at
    ) {
      return;
    }

    const proof = transactionProofs[transaction.id]?.proof;

    if (!proof) return;

    Alert.alert(
      "Delete Handover Proof?",
      "This photo will be permanently deleted. You can upload a new photo afterwards.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setCodLoading(true);

            try {
              const storagePath = await deleteCodTransactionHandoverProof(
                transaction.id,
                me,
              );

              setTransactionProofs((previous) => ({
                ...previous,
                [transaction.id]: null,
              }));

              try {
                await deleteCodHandoverProof(storagePath);
              } catch (cleanupError) {
                console.error("COD proof storage cleanup error:", cleanupError);
              }

              toast.success("Handover proof deleted.");
            } catch (error) {
              toast.error(getAuthErrorMessage(error));
            } finally {
              setCodLoading(false);
            }
          },
        },
      ],
    );
  };

  const onCancelCodProposal = async (requestId: string) => {
    if (isReadOnly || codLoading) return;

    setCodLoading(true);

    try {
      await cancelCodOrderRequest(requestId);
      await refreshCodTransactions();
      toast.success("COD proposal cancelled");
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setCodLoading(false);
    }
  };

  const onRejectCodProposal = async (requestId: string) => {
    if (isReadOnly || codLoading) return;

    setCodLoading(true);

    try {
      await rejectCodOrderRequest(requestId);
      await refreshCodTransactions();
      toast.success("COD proposal rejected");
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setCodLoading(false);
    }
  };

  const onAcceptCodProposal = async (requestId: string) => {
    if (isReadOnly || codLoading || !me || !id) return;

    setCodLoading(true);

    try {
      // Ambil maklumat proposal sebelum status berubah.
      const acceptedRequest = codRequests.find(
        (request) => request.id === requestId,
      );

      if (!acceptedRequest) {
        throw new Error("COD proposal not found.");
      }

      // Terima proposal dan cipta transaksi.
      await acceptCodOrderRequest(requestId);

      // Refresh status dan transaction details.
      await refreshCodTransactions();

      // Hantar notification kepada buyer.
      const total = acceptedRequest.items.reduce(
        (sum, item) => sum + item.quantity * Number(item.unit_price),
        0,
      );

      const itemLines = acceptedRequest.items.map(
        (item) =>
          `• ${item.listing_title} — Qty: ${item.quantity} × RM ${Number(item.unit_price).toFixed(2)}`,
      );

      const notificationMessage = [
        "COD Proposal Accepted!",
        "",
        "Good news! The seller has accepted your COD proposal.",
        "",
        "Accepted Items:",
        ...itemLines,
        "",
        `Total: RM ${total.toFixed(2)}`,
        "",
        "Your COD transaction is now active.",
        "Open this chat to view your transaction and handover details.",
      ].join("\n");

      try {
        await sendMessage(id, me, notificationMessage);
        toast.success("COD accepted. Buyer has been notified.");
      } catch (notificationError) {
        // Transaction sudah berjaya diwujudkan.
        // Jangan anggap acceptance gagal hanya kerana mesej gagal dihantar.
        console.error("COD acceptance notification error:", notificationError);
        toast.success(
          "COD transaction created, but notification could not be sent.",
        );
      }
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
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
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setCodLoading(false);
    }
  };

  const handleDeleteMessage = (message: Message) => {
    if (message.sender_id !== me || message.deleted_at) return;

    Alert.alert(
      "Delete message?",
      "This message will be deleted for everyone in this conversation.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteMessage(message.id);

              setMessages((previous) =>
                previous.map((item) =>
                  item.id === message.id
                    ? {
                        ...item,
                        deleted_at: new Date().toISOString(),
                        deleted_by: me ?? null,
                        image_url: null,
                      }
                    : item,
                ),
              );
            } catch (error) {
              console.error("Delete message error:", error);
              Alert.alert(
                "Unable to delete message",
                "Please try again later.",
              );
            }
          },
        },
      ],
    );
  };

  const onSubmitReport = async () => {
    if (!reportTransactionId || reportLoading) return;

    const details = reportDetails.trim();

    if (!details) {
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
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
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
  const isBuyer = me === conv.buyer_id;

  const pendingRequest: CodOrderRequest | undefined = codRequests.find(
    (request) => request.status === "pending",
  );

  const canSend = !!text.trim() && !sending;

  const findInquiryListing = (listingId: string | null) => {
    if (!listingId) return undefined;

    return conversationListings.find((listing) => listing.id === listingId);
  };

  const activeTransactions = transactions.filter(
    (transaction) => transaction.status !== "completed",
  );

  const completedTransactions = transactions.filter(
    (transaction) => transaction.status === "completed",
  );

  const transactionGroups = [
    {
      title: "Active Transactions",
      items: activeTransactions,
    },
    {
      title: "Completed Transactions",
      items: completedTransactions,
    },
  ].filter((group) => group.items.length > 0);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Chat header */}
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Go back" onPress={goBack} />

        <Avatar
          uri={other?.avatar_url}
          name={other?.full_name}
          size={40}
          borderUri={sellerBorderUri}
        />

        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {other?.full_name ?? "User"}
          </Text>
          {other?.is_student_verified && <StudentBadge />}
        </View>

        <View style={styles.receiptButtonWrapper}>
          <Pressable
            style={styles.headerAction}
            onPress={openCodReceipt}
            accessibilityRole="button"
            accessibilityLabel="Open COD proposals and transactions"
          >
            <Ionicons
              name="receipt-outline"
              size={23}
              color={theme.colors.primary}
            />

            {hasUnreadCodNotifications && (
              <View style={styles.receiptNotificationDot} />
            )}
          </Pressable>
        </View>

        <SafetyMenu
          targetAvatarUrl={other?.avatar_url}
          listingTitle={conv.listing?.title}
          targetUserId={isBuyer ? conv.seller_id : conv.buyer_id}
          targetName={other?.full_name}
          listingId={conv.listing?.id}
          conversationId={id}
          onBlocked={goBack}
          onHidden={goBack}
        />
      </View>

      {/* COD bottom sheet */}
      <Modal
        visible={codModalVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeCodModal}
      >
        <GestureHandlerRootView style={styles.codGestureRoot}>
          <View style={styles.codModalOverlay}>
            <Pressable
              style={styles.codModalBackdrop}
              onPress={closeCodModal}
            />

            <Animated.View style={[styles.codModalCard, codSheetAnimatedStyle]}>
              <GestureDetector gesture={codDragGesture}>
                <Animated.View style={styles.codModalDragArea}>
                  <View style={styles.codModalHandle} />
                </Animated.View>
              </GestureDetector>

              <View style={styles.codModalHeader}>
                <View>
                  <Text style={styles.codModalTitle}>Cash on Delivery</Text>
                  <Text style={styles.codSummary}>
                    Manage proposals and transactions
                  </Text>
                </View>

                <Pressable
                  onPress={closeCodModal}
                  accessibilityRole="button"
                  accessibilityLabel="Close COD"
                  style={styles.codModalClose}
                >
                  <Ionicons name="close" size={24} color={theme.colors.text} />
                </Pressable>
              </View>

              <ScrollView
                style={styles.codContent}
                contentContainerStyle={styles.codContentInner}
                nestedScrollEnabled
                showsVerticalScrollIndicator
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.codPanel}>
                  {/* BUYER: view and manage submitted proposal */}
                  {isBuyer && (
                    <View style={styles.codSection}>
                      {pendingRequest && pendingRequest.buyer_id === me ? (
                        <View style={styles.codProposal}>
                          <Text style={styles.codSectionTitle}>
                            Your COD Proposal
                          </Text>

                          <Text style={styles.codDescription}>
                            Waiting for the seller to review your proposal.
                          </Text>

                          {pendingRequest.items.map((item) => (
                            <View key={item.id} style={styles.codProposalItem}>
                              <View style={styles.codItemInfo}>
                                <Text style={styles.codItemTitle}>
                                  {item.listing_title}
                                </Text>
                                <Text style={styles.codDescription}>
                                  Qty: {item.quantity} × RM{" "}
                                  {Number(item.unit_price).toFixed(2)}
                                </Text>
                              </View>

                              <Text style={styles.codProposalLineTotal}>
                                RM{" "}
                                {(
                                  item.quantity * Number(item.unit_price)
                                ).toFixed(2)}
                              </Text>
                            </View>
                          ))}

                          <View style={styles.codTotal}>
                            <Text style={styles.codTotalLabel}>
                              Grand Total
                            </Text>
                            <Text style={styles.codTotalValue}>
                              RM{" "}
                              {pendingRequest.items
                                .reduce(
                                  (sum, item) =>
                                    sum +
                                    item.quantity * Number(item.unit_price),
                                  0,
                                )
                                .toFixed(2)}
                            </Text>
                          </View>

                          {!isReadOnly && (
                            <Pressable
                              style={styles.codCancelButton}
                              onPress={() =>
                                onCancelCodProposal(pendingRequest.id)
                              }
                              disabled={codLoading}
                            >
                              <Text style={styles.codCancelText}>
                                Cancel Proposal
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      ) : (
                        <Text style={styles.codDescription}>
                          You don&apos;t have any pending COD proposal. Visit
                          your Cart to select products and send a proposal.
                        </Text>
                      )}
                    </View>
                  )}

                  {/* SELLER: review buyer proposal */}
                  {!isBuyer &&
                    codRequests
                      .filter((request) => request.status === "pending")
                      .map((request) => (
                        <View key={request.id} style={styles.codProposal}>
                          <Text style={styles.codSectionTitle}>
                            Buyer COD Proposal
                          </Text>

                          <Text style={styles.codDescription}>
                            Review the requested items and quantities.
                          </Text>

                          <View style={styles.codHandoverInfo}>
                            <View style={styles.codHandoverRow}>
                              <Ionicons
                                name="cube-outline"
                                size={18}
                                color={theme.colors.primary}
                              />
                              <View style={styles.codHandoverText}>
                                <Text style={styles.codHandoverLabel}>
                                  Handover Method
                                </Text>
                                <Text style={styles.codHandoverValue}>
                                  {request.handover_method === "seller_delivery"
                                    ? "Seller Delivery"
                                    : request.handover_method === "meetup"
                                      ? "Meet-up"
                                      : "Not specified"}
                                </Text>
                              </View>
                            </View>

                            <View style={styles.codHandoverRow}>
                              <Ionicons
                                name="location-outline"
                                size={18}
                                color={theme.colors.primary}
                              />
                              <View style={styles.codHandoverText}>
                                <Text style={styles.codHandoverLabel}>
                                  Campus / Location
                                </Text>
                                <Text style={styles.codHandoverValue}>
                                  {request.general_location || "Not specified"}
                                </Text>
                              </View>
                            </View>
                          </View>

                          {request.items.map((item) => (
                            <View key={item.id} style={styles.codProposalItem}>
                              <View style={styles.codItemInfo}>
                                <Text style={styles.codItemTitle}>
                                  {item.listing_title}
                                </Text>
                                <Text style={styles.codDescription}>
                                  Qty: {item.quantity} × RM{" "}
                                  {Number(item.unit_price).toFixed(2)}
                                </Text>
                              </View>

                              <Text style={styles.codProposalLineTotal}>
                                RM{" "}
                                {(
                                  item.quantity * Number(item.unit_price)
                                ).toFixed(2)}
                              </Text>
                            </View>
                          ))}

                          <View style={styles.codTotal}>
                            <Text style={styles.codTotalLabel}>
                              Grand Total
                            </Text>
                            <Text style={styles.codTotalValue}>
                              RM{" "}
                              {request.items
                                .reduce(
                                  (sum, item) =>
                                    sum +
                                    item.quantity * Number(item.unit_price),
                                  0,
                                )
                                .toFixed(2)}
                            </Text>
                          </View>

                          {!isReadOnly && (
                            <View style={styles.codActionRow}>
                              <Pressable
                                style={[
                                  styles.codButton,
                                  styles.codActionButton,
                                  { backgroundColor: "#C0392B" },
                                ]}
                                onPress={() => onRejectCodProposal(request.id)}
                                disabled={codLoading}
                              >
                                <Text style={styles.codButtonText}>Reject</Text>
                              </Pressable>

                              <Pressable
                                style={[
                                  styles.codButton,
                                  styles.codActionButton,
                                ]}
                                onPress={() => onAcceptCodProposal(request.id)}
                                disabled={codLoading}
                              >
                                {codLoading ? (
                                  <ActivityIndicator
                                    color={theme.colors.white}
                                  />
                                ) : (
                                  <Text style={styles.codButtonText}>
                                    Accept & Create COD
                                  </Text>
                                )}
                              </Pressable>
                            </View>
                          )}
                        </View>
                      ))}

                  {/* Transactions */}
                  {transactions.length === 0 ? (
                    <Text style={styles.codDescription}>
                      {pendingRequest
                        ? "Waiting for the COD proposal to be processed."
                        : "No COD transaction yet."}
                    </Text>
                  ) : (
                    transactionGroups.map((group) => (
                      <View
                        key={group.title}
                        style={styles.codTransactionGroup}
                      >
                        <Text style={styles.codTransactionGroupTitle}>
                          {group.title}
                        </Text>

                        {group.items.map((transaction, index) => {
                          const isSeller = me === transaction.seller_id;
                          const confirmed = isSeller
                            ? !!transaction.seller_confirmed_at
                            : !!transaction.buyer_confirmed_at;
                          const proofEntry = transactionProofs[transaction.id];
                          const hasProof = !!proofEntry;

                          const canConfirm = isSeller
                            ? transaction.status === "pending" &&
                              !transaction.seller_confirmed_at &&
                              hasProof
                            : transaction.status === "pending" &&
                              !!transaction.seller_confirmed_at &&
                              !transaction.buyer_confirmed_at &&
                              hasProof;

                          const items = transactionItems[transaction.id] ?? [];

                          const transactionTotal = items.reduce(
                            (sum, item) =>
                              sum + item.quantity * Number(item.unit_price),
                            0,
                          );

                          return (
                            <View
                              key={transaction.id}
                              style={styles.codTransaction}
                            >
                              {transaction.status === "completed" ? (
                                <Pressable
                                  style={styles.completedTransactionHeader}
                                  onPress={() =>
                                    setSelectedCompletedTransaction(transaction)
                                  }
                                  accessibilityRole="button"
                                  accessibilityLabel={`View details for completed purchase ${index + 1}`}
                                >
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.codSectionTitle}>
                                      Purchase #{index + 1}
                                    </Text>
                                    <Text style={styles.codDescription}>
                                      View transaction details
                                    </Text>
                                  </View>

                                  <Ionicons
                                    name="chevron-forward"
                                    size={20}
                                    color={theme.colors.primary}
                                  />
                                </Pressable>
                              ) : (
                                <Text style={styles.codSectionTitle}>
                                  Purchase #{index + 1}
                                </Text>
                              )}

                              {transaction.status !== "completed" && (
                                <>
                                  <Text style={styles.codDescription}>
                                    {new Date(
                                      transaction.created_at,
                                    ).toLocaleDateString("en-MY", {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    })}
                                  </Text>

                                  {items.length > 0 ? (
                                    <>
                                      {items.map((item) => (
                                        <View
                                          key={item.id}
                                          style={styles.codTransactionProduct}
                                        >
                                          {item.image_url ? (
                                            <Image
                                              source={{ uri: item.image_url }}
                                              style={
                                                styles.codTransactionProductImage
                                              }
                                              contentFit="cover"
                                            />
                                          ) : (
                                            <View
                                              style={[
                                                styles.codTransactionProductImage,
                                                styles.codTransactionProductImageEmpty,
                                              ]}
                                            >
                                              <Ionicons
                                                name="image-outline"
                                                size={22}
                                                color={theme.colors.disabled}
                                              />
                                            </View>
                                          )}

                                          <View
                                            style={
                                              styles.codTransactionProductInfo
                                            }
                                          >
                                            <Text style={styles.codItemTitle}>
                                              {item.listing_title}
                                            </Text>
                                            <Text style={styles.codDescription}>
                                              Qty: {item.quantity} × RM{" "}
                                              {Number(item.unit_price).toFixed(
                                                2,
                                              )}
                                            </Text>
                                          </View>

                                          <Text
                                            style={styles.codProposalLineTotal}
                                          >
                                            RM{" "}
                                            {(
                                              item.quantity *
                                              Number(item.unit_price)
                                            ).toFixed(2)}
                                          </Text>
                                        </View>
                                      ))}

                                      <View style={styles.codTotal}>
                                        <Text style={styles.codTotalLabel}>
                                          Grand Total
                                        </Text>
                                        <Text style={styles.codTotalValue}>
                                          RM {transactionTotal.toFixed(2)}
                                        </Text>
                                      </View>
                                    </>
                                  ) : (
                                    <>
                                      <Text style={styles.codDescription}>
                                        Listing:{" "}
                                        {transaction.listing?.title ??
                                          "Listing unavailable"}
                                      </Text>
                                      <Text style={styles.codDescription}>
                                        Quantity: {transaction.quantity}
                                      </Text>
                                    </>
                                  )}

                                  {(() => {
                                    const handover =
                                      transactionHandovers[transaction.id];

                                    if (!handover) return null;

                                    return (
                                      <View style={styles.codHandoverInfo}>
                                        <Text style={styles.codSectionTitle}>
                                          Handover Details
                                        </Text>

                                        <View style={styles.codHandoverRow}>
                                          <Ionicons
                                            name="cube-outline"
                                            size={18}
                                            color={theme.colors.primary}
                                          />
                                          <View style={styles.codHandoverText}>
                                            <Text
                                              style={styles.codHandoverLabel}
                                            >
                                              Handover Method
                                            </Text>
                                            <Text
                                              style={styles.codHandoverValue}
                                            >
                                              {handover.handover_method ===
                                              "seller_delivery"
                                                ? "Seller Delivery"
                                                : "Meet-up"}
                                            </Text>
                                          </View>
                                        </View>

                                        {handover.handover_method ===
                                        "seller_delivery" ? (
                                          <>
                                            {[
                                              [
                                                "Recipient",
                                                handover.recipient_name,
                                              ],
                                              ["Phone", handover.phone],
                                              ["Campus", handover.campus],
                                              ["Block", handover.block],
                                              ["Room", handover.room],
                                              [
                                                "Additional Instructions",
                                                handover.additional_instructions,
                                              ],
                                            ].map(([label, value]) =>
                                              value ? (
                                                <View
                                                  key={label}
                                                  style={styles.codHandoverText}
                                                >
                                                  <Text
                                                    style={
                                                      styles.codHandoverLabel
                                                    }
                                                  >
                                                    {label}
                                                  </Text>
                                                  <Text
                                                    style={
                                                      styles.codHandoverValue
                                                    }
                                                  >
                                                    {value}
                                                  </Text>
                                                </View>
                                              ) : null,
                                            )}
                                          </>
                                        ) : (
                                          <>
                                            <View
                                              style={styles.codHandoverText}
                                            >
                                              <Text
                                                style={styles.codHandoverLabel}
                                              >
                                                Meet-up Location
                                              </Text>
                                              <Text
                                                style={styles.codHandoverValue}
                                              >
                                                {handover.meetup_location ||
                                                  "Not specified"}
                                              </Text>
                                            </View>

                                            {handover.meetup_instructions ? (
                                              <View
                                                style={styles.codHandoverText}
                                              >
                                                <Text
                                                  style={
                                                    styles.codHandoverLabel
                                                  }
                                                >
                                                  Additional Instructions
                                                </Text>
                                                <Text
                                                  style={
                                                    styles.codHandoverValue
                                                  }
                                                >
                                                  {handover.meetup_instructions}
                                                </Text>
                                              </View>
                                            ) : null}
                                          </>
                                        )}
                                      </View>
                                    );
                                  })()}

                                  {transaction.status === "pending" && (
                                    <>
                                      {isSeller &&
                                        !transaction.seller_confirmed_at &&
                                        !hasProof && (
                                          <Pressable
                                            style={styles.codButton}
                                            onPress={() =>
                                              onPickCodHandoverProof(
                                                transaction,
                                              )
                                            }
                                            disabled={isReadOnly || codLoading}
                                          >
                                            {codLoading ? (
                                              <ActivityIndicator
                                                color={theme.colors.white}
                                              />
                                            ) : (
                                              <View
                                                style={{
                                                  flexDirection: "row",
                                                  alignItems: "center",
                                                  gap: 8,
                                                }}
                                              >
                                                <Ionicons
                                                  name="camera-outline"
                                                  size={18}
                                                  color="#FFFFFF"
                                                />
                                                <Text
                                                  style={styles.codButtonText}
                                                >
                                                  Upload Handover Proof
                                                </Text>
                                              </View>
                                            )}
                                          </Pressable>
                                        )}

                                      {!hasProof && (
                                        <Text style={styles.codDescription}>
                                          {isSeller
                                            ? "Upload a handover photo before confirming delivery."
                                            : "Waiting for the seller to upload handover proof."}
                                        </Text>
                                      )}
                                    </>
                                  )}

                                  {proofEntry?.imageUrl && (
                                    <View style={{ gap: 8, marginTop: 12 }}>
                                      <View
                                        style={{
                                          flexDirection: "row",
                                          alignItems: "center",
                                          gap: 6,
                                        }}
                                      >
                                        <Ionicons
                                          name="shield-checkmark-outline"
                                          size={18}
                                          color={theme.colors.primary}
                                        />
                                        <Text style={styles.codSectionTitle}>
                                          Handover Proof
                                        </Text>
                                      </View>

                                      <Pressable
                                        onPress={() =>
                                          setSelectedImage(proofEntry.imageUrl)
                                        }
                                        accessibilityRole="button"
                                        accessibilityLabel="View handover proof"
                                      >
                                        <Image
                                          source={{ uri: proofEntry.imageUrl }}
                                          style={{
                                            width: "100%",
                                            height: 190,
                                            borderRadius: 12,
                                            backgroundColor:
                                              theme.colors.surface,
                                          }}
                                          contentFit="cover"
                                        />
                                      </Pressable>

                                      <Text style={styles.codDescription}>
                                        Uploaded:{" "}
                                        {new Date(
                                          proofEntry.proof.created_at,
                                        ).toLocaleString("en-MY", {
                                          day: "numeric",
                                          month: "short",
                                          year: "numeric",
                                          hour: "numeric",
                                          minute: "2-digit",
                                        })}
                                      </Text>

                                      {isSeller &&
                                        transaction.status === "pending" &&
                                        !transaction.seller_confirmed_at &&
                                        !transaction.buyer_confirmed_at && (
                                          <View
                                            style={{
                                              flexDirection: "row",
                                              gap: 8,
                                              marginTop: 4,
                                            }}
                                          >
                                            <Pressable
                                              style={[
                                                styles.codButton,
                                                {
                                                  flex: 1,
                                                  opacity: codLoading ? 0.6 : 1,
                                                },
                                              ]}
                                              onPress={() =>
                                                onPickCodHandoverProof(
                                                  transaction,
                                                )
                                              }
                                              disabled={
                                                isReadOnly || codLoading
                                              }
                                            >
                                              {codLoading ? (
                                                <ActivityIndicator
                                                  color={theme.colors.white}
                                                />
                                              ) : (
                                                <View
                                                  style={{
                                                    flexDirection: "row",
                                                    alignItems: "center",
                                                    gap: 6,
                                                  }}
                                                >
                                                  <Ionicons
                                                    name="camera-outline"
                                                    size={17}
                                                    color="#FFFFFF"
                                                  />
                                                  <Text
                                                    style={styles.codButtonText}
                                                  >
                                                    Retake Photo
                                                  </Text>
                                                </View>
                                              )}
                                            </Pressable>

                                            <Pressable
                                              style={[
                                                styles.codButton,
                                                {
                                                  flex: 1,
                                                  backgroundColor: "#C0392B",
                                                  opacity: codLoading ? 0.6 : 1,
                                                },
                                              ]}
                                              onPress={() =>
                                                onDeleteCodHandoverProof(
                                                  transaction,
                                                )
                                              }
                                              disabled={
                                                isReadOnly || codLoading
                                              }
                                            >
                                              <View
                                                style={{
                                                  flexDirection: "row",
                                                  alignItems: "center",
                                                  gap: 6,
                                                }}
                                              >
                                                <Ionicons
                                                  name="trash-outline"
                                                  size={17}
                                                  color="#FFFFFF"
                                                />
                                                <Text
                                                  style={styles.codButtonText}
                                                >
                                                  Delete Photo
                                                </Text>
                                              </View>
                                            </Pressable>
                                          </View>
                                        )}
                                    </View>
                                  )}

                                  <Text style={styles.codDescription}>
                                    Seller:{" "}
                                    {transaction.seller_confirmed_at
                                      ? "Confirmed"
                                      : "Waiting"}
                                  </Text>
                                  <Text style={styles.codDescription}>
                                    Buyer:{" "}
                                    {transaction.buyer_confirmed_at
                                      ? "Confirmed"
                                      : "Waiting"}
                                  </Text>
                                </>
                              )}

                              {transaction.status === "completed" ? (
                                <Text style={styles.codCompleted}>
                                  Transaction completed
                                </Text>
                              ) : transaction.status === "needs_review" ? (
                                <Text style={styles.codDescription}>
                                  This transaction is under review. Please wait
                                  for the moderation team.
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
                                  style={[
                                    styles.codButton,
                                    {
                                      opacity:
                                        !canConfirm || codLoading ? 0.45 : 1,
                                    },
                                  ]}
                                  onPress={() => onConfirmCod(transaction)}
                                  disabled={
                                    isReadOnly || codLoading || !canConfirm
                                  }
                                >
                                  <Text style={styles.codButtonText}>
                                    {codLoading
                                      ? "Please wait..."
                                      : isSeller
                                        ? confirmed
                                          ? "Handover Confirmed"
                                          : "Confirm Handover"
                                        : confirmed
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
                                  <Ionicons
                                    name="flag-outline"
                                    size={17}
                                    color="#C0392B"
                                  />
                                  <Text style={styles.reportButtonText}>
                                    Report Transaction
                                  </Text>
                                </Pressable>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    ))
                  )}
                </View>
              </ScrollView>
            </Animated.View>
          </View>
        </GestureHandlerRootView>
      </Modal>

      {/* Chat messages */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <FlatList
          data={messages}
          inverted
          keyExtractor={(message) => message.id}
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
                <Pressable
                  style={[
                    styles.bubble,
                    mine ? styles.mine : styles.theirs,
                    item.image_url && styles.imageBubble,
                    item.message_type === "product_inquiry" &&
                      styles.inquiryBubble,
                  ]}
                  onLongPress={
                    mine && !item.deleted_at
                      ? () => handleDeleteMessage(item)
                      : undefined
                  }
                  delayLongPress={400}
                  disabled={!mine || !!item.deleted_at}
                >
                  {item.deleted_at ? (
                    <Text
                      style={[
                        styles.body,
                        { fontStyle: "italic", opacity: 0.75 },
                        mine && { color: theme.colors.white },
                      ]}
                    >
                      This message was deleted
                    </Text>
                  ) : (
                    <>
                      {item.message_type === "product_inquiry" ? (
                        <ProductInquiryCard
                          listing={findInquiryListing(item.listing_id)}
                        />
                      ) : (
                        <>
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
                        </>
                      )}
                    </>
                  )}
                </Pressable>

                <Text style={styles.time}>
                  {clock(item.created_at)}
                  {mine && item.read_at ? " · Read" : ""}
                </Text>
              </View>
            );
          }}
        />

        {/* Message composer */}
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
        visible={!!selectedCompletedTransaction}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedCompletedTransaction(null)}
      >
        <View style={styles.reportOverlay}>
          <View style={styles.completedDetailCard}>
            <View style={styles.reportHeader}>
              <Text style={styles.reportTitle}>Transaction Details</Text>

              <Pressable
                onPress={() => setSelectedCompletedTransaction(null)}
                accessibilityRole="button"
                accessibilityLabel="Close transaction details"
              >
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </Pressable>
            </View>

            {selectedCompletedTransaction &&
              (() => {
                const transaction = selectedCompletedTransaction;
                const items = transactionItems[transaction.id] ?? [];
                const handover = transactionHandovers[transaction.id];

                const total = items.reduce(
                  (sum, item) => sum + item.quantity * Number(item.unit_price),
                  0,
                );

                const formatDate = (value: string | null) =>
                  value
                    ? new Date(value).toLocaleString("en-MY", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : "Not available";

                return (
                  <ScrollView
                    style={{ flexGrow: 0 }}
                    contentContainerStyle={{ gap: 16, paddingBottom: 12 }}
                    showsVerticalScrollIndicator={false}
                  >
                    <View style={styles.completedDetailStatus}>
                      <Ionicons
                        name="checkmark-circle"
                        size={25}
                        color={theme.colors.primary}
                      />
                      <Text style={styles.codCompleted}>
                        Transaction Completed
                      </Text>
                    </View>

                    <View style={styles.completedDetailSection}>
                      <Text style={styles.codSectionTitle}>
                        Purchased Items
                      </Text>

                      {items.length > 0 ? (
                        <>
                          {items.map((item) => (
                            <View
                              key={item.id}
                              style={styles.codTransactionProduct}
                            >
                              {item.image_url ? (
                                <Image
                                  source={{ uri: item.image_url }}
                                  style={styles.codTransactionProductImage}
                                  contentFit="cover"
                                />
                              ) : (
                                <View
                                  style={[
                                    styles.codTransactionProductImage,
                                    styles.codTransactionProductImageEmpty,
                                  ]}
                                >
                                  <Ionicons
                                    name="image-outline"
                                    size={22}
                                    color={theme.colors.disabled}
                                  />
                                </View>
                              )}

                              <View style={styles.codTransactionProductInfo}>
                                <Text style={styles.codItemTitle}>
                                  {item.listing_title}
                                </Text>
                                <Text style={styles.codDescription}>
                                  Qty: {item.quantity} × RM{" "}
                                  {Number(item.unit_price).toFixed(2)}
                                </Text>
                              </View>

                              <Text style={styles.codProposalLineTotal}>
                                RM{" "}
                                {(
                                  item.quantity * Number(item.unit_price)
                                ).toFixed(2)}
                              </Text>
                            </View>
                          ))}

                          <View style={styles.codTotal}>
                            <Text style={styles.codTotalLabel}>
                              Grand Total
                            </Text>
                            <Text style={styles.codTotalValue}>
                              RM {total.toFixed(2)}
                            </Text>
                          </View>
                        </>
                      ) : (
                        <Text style={styles.codDescription}>
                          {transaction.listing?.title ?? "Listing unavailable"}
                          {"\n"}
                          Quantity: {transaction.quantity}
                        </Text>
                      )}
                    </View>

                    <View style={styles.completedDetailSection}>
                      <Text style={styles.codSectionTitle}>
                        Handover Information
                      </Text>

                      {handover ? (
                        <>
                          <Text style={styles.codHandoverLabel}>
                            Handover Method
                          </Text>
                          <Text style={styles.codHandoverValue}>
                            {handover.handover_method === "seller_delivery"
                              ? "Seller Delivery"
                              : "Meet-up"}
                          </Text>

                          {handover.handover_method === "seller_delivery" ? (
                            [
                              ["Recipient", handover.recipient_name],
                              ["Phone", handover.phone],
                              ["Campus", handover.campus],
                              ["Block", handover.block],
                              ["Room", handover.room],
                              [
                                "Instructions",
                                handover.additional_instructions,
                              ],
                            ].map(([label, value]) =>
                              value ? (
                                <View key={label} style={{ gap: 3 }}>
                                  <Text style={styles.codHandoverLabel}>
                                    {label}
                                  </Text>
                                  <Text style={styles.codHandoverValue}>
                                    {value}
                                  </Text>
                                </View>
                              ) : null,
                            )
                          ) : (
                            <>
                              <Text style={styles.codHandoverLabel}>
                                Meet-up Location
                              </Text>
                              <Text style={styles.codHandoverValue}>
                                {handover.meetup_location || "Not specified"}
                              </Text>

                              {handover.meetup_instructions ? (
                                <>
                                  <Text style={styles.codHandoverLabel}>
                                    Instructions
                                  </Text>
                                  <Text style={styles.codHandoverValue}>
                                    {handover.meetup_instructions}
                                  </Text>
                                </>
                              ) : null}
                            </>
                          )}
                        </>
                      ) : (
                        <Text style={styles.codDescription}>
                          Handover information unavailable.
                        </Text>
                      )}
                    </View>

                    <View style={styles.completedDetailSection}>
                      <Text style={styles.codSectionTitle}>Confirmation</Text>

                      <Text style={styles.codDescription}>
                        Seller:{" "}
                        {transaction.seller_confirmed_at
                          ? `Confirmed · ${formatDate(transaction.seller_confirmed_at)}`
                          : "Waiting"}
                      </Text>

                      <Text style={styles.codDescription}>
                        Buyer:{" "}
                        {transaction.buyer_confirmed_at
                          ? `Confirmed · ${formatDate(transaction.buyer_confirmed_at)}`
                          : "Waiting"}
                      </Text>
                    </View>

                    <View style={styles.completedDetailSection}>
                      <Text style={styles.codSectionTitle}>
                        Transaction Date
                      </Text>

                      <Text style={styles.codDescription}>
                        Created: {formatDate(transaction.created_at)}
                      </Text>

                      <Text style={styles.codDescription}>
                        Completed: {formatDate(transaction.completed_at)}
                      </Text>
                    </View>
                  </ScrollView>
                );
              })()}
          </View>
        </View>
      </Modal>

      {/* Transaction report modal */}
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
  headerAction: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.background,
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
    maxWidth: "88%",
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
  inquiryBubble: {
    padding: 6,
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
  messageImage: {
    width: 240,
    height: 320,
    borderRadius: 12,
    backgroundColor: "#000000",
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

  // Product inquiry card
  inquiryCard: {
    width: 240,
    padding: 10,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
    gap: 9,
  },
  inquiryLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  inquiryLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  inquiryContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  inquiryImage: {
    width: 68,
    height: 68,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.placeholder,
  },
  inquiryImageEmpty: {
    alignItems: "center",
    justifyContent: "center",
  },
  inquiryInfo: {
    flex: 1,
    gap: 5,
  },
  inquiryTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  inquiryUnavailable: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },

  // Image viewer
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

  // COD bottom sheet
  codModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  codModalCard: {
    width: "100%",
    maxHeight: "90%",
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: 10,
    paddingBottom: 24,
    zIndex: 1,
  },
  codModalBackdrop: {
    ...StyleSheet.absoluteFill,
    zIndex: 0,
  },
  codModalHandle: {
    alignSelf: "center",
    width: 42,
    height: 5,
    borderRadius: 5,
    backgroundColor: theme.colors.border,
    marginBottom: 14,
  },
  codModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  codModalTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  codModalClose: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.full,
  },
  codSummary: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  codContent: {
    flexGrow: 0,
    maxHeight: SCREEN.height * 0.72,
  },
  codContentInner: {
    paddingBottom: 8,
  },
  codPanel: {
    paddingVertical: theme.spacing.md,
    gap: 12,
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
  codSection: {
    gap: 10,
    paddingTop: 10,
  },
  codSectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  codTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  codTotalLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  codTotalValue: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.primary,
  },
  codProposal: {
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
  },
  codProposalItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  codProposalLineTotal: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  codActionRow: {
    flexDirection: "row",
    gap: 8,
  },
  codActionButton: {
    flex: 1,
  },
  codCancelButton: {
    alignItems: "center",
    padding: 10,
    borderWidth: 1,
    borderColor: "#C0392B",
    borderRadius: theme.radius.md,
  },
  codCancelText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: "#C0392B",
  },
  codHistory: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  codHistoryStatus: {
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },
  codTransaction: {
    gap: 8,
    paddingTop: 12,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },

  // Transaction report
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
  codGestureRoot: {
    flex: 1,
  },
  codTransactionGroup: {
    gap: 10,
    marginTop: 12,
  },

  codTransactionGroupTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  codTransactionProduct: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 7,
  },

  codTransactionProductImage: {
    width: 58,
    height: 58,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.placeholder,
  },

  codTransactionProductImageEmpty: {
    alignItems: "center",
    justifyContent: "center",
  },

  codTransactionProductInfo: {
    flex: 1,
    gap: 4,
  },
  codItemInfo: {
    flex: 1,
    gap: 4,
  },
  codItemTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  codHandoverInfo: {
    gap: 12,
    padding: 12,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  codHandoverRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  codHandoverText: {
    flex: 1,
    gap: 3,
  },
  codHandoverLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  codHandoverValue: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  codModalDragArea: {
    width: "100%",
    alignItems: "center",
    paddingVertical: 8,
  },
  receiptButtonWrapper: {
    position: "relative",
  },
  receiptNotificationDot: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#E53935",
    borderWidth: 1.5,
    borderColor: theme.colors.background,
  },
  completedTransactionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    gap: 10,
  },

  completedDetailCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: 20,
    gap: 16,
    maxHeight: "85%",
  },

  completedDetailStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  completedDetailSection: {
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
});
