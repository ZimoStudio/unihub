import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
  hasReviewedProductTransaction,
  hasReviewedTransaction,
  submitProductReview,
  submitSellerReview,
} from "@/lib/reviews";
import type { PurchaseDetailsData } from "@/lib/transactions";
import { fetchPurchaseDetails } from "@/lib/transactions";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PurchaseDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, isReadOnly } = useAuth();

  const [transaction, setTransaction] = useState<PurchaseDetailsData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [productReviewed, setProductReviewed] = useState(false);
  const [productReviewRating, setProductReviewRating] = useState(5);
  const [productReviewComment, setProductReviewComment] = useState("");
  const [productReviewLoading, setProductReviewLoading] = useState(false);

  // Load transaction
  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const data = await fetchPurchaseDetails(id);
        if (active) setTransaction(data);
      } catch (e) {
        if (active) {
          setError(
            e instanceof Error ? e.message : "Failed to load purchase details.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    if (session?.user.id && id) {
      void load();
    }

    return () => {
      active = false;
    };
  }, [id, session?.user.id]);

  // Check whether buyer has reviewed
  useEffect(() => {
    let active = true;

    const checkReview = async () => {
      if (
        !transaction ||
        transaction.status !== "completed" ||
        transaction.buyer_id !== session?.user.id
      ) {
        return;
      }

      try {
        const result = await hasReviewedTransaction(transaction.id);
        if (active) setReviewed(result);
      } catch (e) {
        console.warn("Gagal menyemak review:", e);
      }
    };

    void checkReview();

    return () => {
      active = false;
    };
  }, [transaction, session?.user.id]);

  // Submit seller review
  const handleSubmitReview = async () => {
    if (isReadOnly || !transaction || reviewLoading) return;

    setReviewLoading(true);

    try {
      await submitSellerReview(transaction.id, reviewRating, reviewComment);

      setReviewed(true);
      setReviewComment("");

      Alert.alert("Berjaya", "Review anda telah dihantar.");
    } catch (e) {
      Alert.alert(
        "Gagal",
        e instanceof Error ? e.message : "Tidak dapat menghantar review.",
      );
    } finally {
      setReviewLoading(false);
    }
  };

  const handleSubmitProductReview = async () => {
    if (isReadOnly || !transaction || productReviewLoading) return;

    setProductReviewLoading(true);

    try {
      await submitProductReview(
        transaction.id,
        productReviewRating,
        productReviewComment,
      );

      setProductReviewed(true);
      setProductReviewComment("");

      Alert.alert("Berjaya", "Product review anda telah dihantar.");
    } catch (e) {
      Alert.alert(
        "Gagal",
        e instanceof Error
          ? e.message
          : "Tidak dapat menghantar product review.",
      );
    } finally {
      setProductReviewLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const checkProductReview = async () => {
      if (
        !transaction ||
        transaction.status !== "completed" ||
        transaction.buyer_id !== session?.user.id
      ) {
        return;
      }

      try {
        const result = await hasReviewedProductTransaction(transaction.id);

        if (active) setProductReviewed(result);
      } catch (e) {
        console.warn("Gagal menyemak product review:", e);
      }
    };

    void checkProductReview();

    return () => {
      active = false;
    };
  }, [transaction, session?.user.id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator
          style={{ marginTop: 50 }}
          color={theme.colors.primary}
        />
      </SafeAreaView>
    );
  }

  if (!transaction || error) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.error}>{error || "Purchase not found."}</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Go Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const completed = transaction.status === "completed";

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Purchase Details</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Product Information */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Product Information</Text>

          {transaction.listing.thumbnail_images?.[0] ||
          transaction.listing.images?.[0] ? (
            <Image
              source={{
                uri:
                  transaction.listing.thumbnail_images?.[0] ||
                  transaction.listing.images?.[0] ||
                  "",
              }}
              style={styles.productImage}
              resizeMode="cover"
            />
          ) : null}

          <Text style={styles.productTitle}>{transaction.listing.title}</Text>

          <Text style={styles.productPrice}>
            RM {transaction.listing.price.toFixed(2)}
          </Text>

          <Text style={styles.detail}>
            Condition: {transaction.listing.condition.replace("_", " ")}
          </Text>

          <Text style={styles.detail}>
            Location: {transaction.listing.location || "Not specified"}
          </Text>
        </View>

        {/* Transaction Status */}
        <View style={styles.card}>
          <Text style={styles.status}>
            {completed ? "Transaction Completed" : "Pending Confirmation"}
          </Text>

          <Text style={styles.detail}>Transaction ID: {transaction.id}</Text>

          <Text style={styles.detail}>
            Order Date: {new Date(transaction.created_at).toLocaleString()}
          </Text>
        </View>

        {/* Transaction Progress */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Transaction Progress</Text>

          <Text style={styles.progress}>
            {completed ? "✓" : "1."} Order created
          </Text>

          <Text style={styles.progress}>
            {transaction.seller_confirmed_at ? "✓" : "2."} Seller confirmed
            handover
          </Text>

          <Text style={styles.progress}>
            {transaction.buyer_confirmed_at ? "✓" : "3."} Buyer confirmed
            receipt
          </Text>

          <Text style={styles.progress}>
            {completed ? "✓" : "4."} Transaction completed
          </Text>
        </View>

        {/* Seller Information */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Seller Information</Text>

          <View style={styles.sellerRow}>
            <View style={styles.sellerAvatar}>
              <Text style={styles.sellerInitial}>
                {transaction.listing.seller?.full_name
                  ?.charAt(0)
                  .toUpperCase() || "S"}
              </Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.sellerName}>
                {transaction.listing.seller?.full_name || "UniHub Seller"}
              </Text>

              {transaction.listing.seller?.is_student_verified && (
                <Text style={styles.verified}>✓ Verified Student</Text>
              )}
            </View>
          </View>
        </View>

        {/* Seller Review */}
        {completed && transaction.buyer_id === session?.user.id && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Rate Your Seller</Text>

            {isReadOnly ? (
              <Text style={styles.detail}>
                Your account is in read-only mode. You can view reviews but
                cannot submit one.
              </Text>
            ) : reviewed ? (
              <Text style={styles.detail}>
                ✓ Thank you! You have submitted your review.
              </Text>
            ) : (
              <>
                <Text style={styles.detail}>
                  How was your experience with this seller?
                </Text>

                <View style={{ flexDirection: "row", gap: 12 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Pressable key={star} onPress={() => setReviewRating(star)}>
                      <Text
                        style={{
                          fontSize: 30,
                          color:
                            star <= reviewRating
                              ? "#F5A623"
                              : theme.colors.border,
                        }}
                      >
                        ★
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <TextInput
                  style={styles.reviewInput}
                  placeholder="Write your review (optional)"
                  placeholderTextColor={theme.colors.textMuted}
                  value={reviewComment}
                  onChangeText={setReviewComment}
                  multiline
                  maxLength={1000}
                />

                <Pressable
                  style={[styles.chatButton, reviewLoading && { opacity: 0.6 }]}
                  onPress={handleSubmitReview}
                  disabled={reviewLoading}
                >
                  <Text style={styles.chatButtonText}>
                    {reviewLoading ? "Submitting..." : "Submit Review"}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        {/* Product Review */}
        {completed && transaction.buyer_id === session?.user.id && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Rate This Product</Text>

            {isReadOnly ? (
              <Text style={styles.detail}>
                Your account is in read-only mode. You can view reviews but
                cannot submit one.
              </Text>
            ) : productReviewed ? (
              <Text style={styles.detail}>
                ✓ Thank you! You have submitted your product review.
              </Text>
            ) : (
              <>
                <Text style={styles.detail}>
                  How would you rate this product?
                </Text>

                <View style={{ flexDirection: "row", gap: 12 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Pressable
                      key={star}
                      onPress={() => setProductReviewRating(star)}
                    >
                      <Text
                        style={{
                          fontSize: 30,
                          color:
                            star <= productReviewRating
                              ? "#F5A623"
                              : theme.colors.border,
                        }}
                      >
                        ★
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <TextInput
                  style={styles.reviewInput}
                  placeholder="Write your product review (optional)"
                  placeholderTextColor={theme.colors.textMuted}
                  value={productReviewComment}
                  onChangeText={setProductReviewComment}
                  multiline
                  maxLength={1000}
                />

                <Pressable
                  style={[
                    styles.chatButton,
                    productReviewLoading && { opacity: 0.6 },
                  ]}
                  onPress={handleSubmitProductReview}
                  disabled={productReviewLoading}
                >
                  <Text style={styles.chatButtonText}>
                    {productReviewLoading
                      ? "Submitting..."
                      : "Submit Product Review"}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        {/* Need Help */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Need help?</Text>

          <Pressable
            style={styles.chatButton}
            onPress={() => router.push(`/chat/${transaction.conversation_id}`)}
          >
            <Text style={styles.chatButtonText}>Chat Seller</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 18,
  },
  back: {
    fontSize: 30,
    color: theme.colors.text,
  },
  title: {
    fontSize: 20,
    fontFamily: theme.fonts.heading,
    color: theme.colors.text,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  card: {
    padding: 18,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 12,
  },
  status: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  detail: {
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.text,
    marginBottom: 4,
  },
  progress: {
    fontSize: 14,
    color: theme.colors.text,
    paddingVertical: 5,
  },
  chatButton: {
    backgroundColor: theme.colors.primary,
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  chatButtonText: {
    color: theme.colors.white,
    fontWeight: "700",
  },
  error: {
    color: theme.colors.text,
    textAlign: "center",
    marginTop: 40,
  },
  link: {
    color: theme.colors.primary,
    textAlign: "center",
    marginTop: 16,
  },
  productImage: {
    width: "100%",
    height: 190,
    borderRadius: 10,
  },
  productTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.text,
  },
  productPrice: {
    fontSize: 20,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  sellerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sellerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sellerInitial: {
    color: theme.colors.white,
    fontSize: 20,
    fontWeight: "700",
  },
  sellerName: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  verified: {
    color: theme.colors.primary,
    fontSize: 12,
    marginTop: 4,
  },
  reviewInput: {
    minHeight: 90,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    padding: 12,
    color: theme.colors.text,
    textAlignVertical: "top",
    fontSize: 14,
  },
});
