import { supabase } from "@/lib/supabase";

export type SellerReview = {
  id: string;
  transaction_id: string;
  buyer_id: string;
  seller_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  listing_title: string | null;
  listing_image: string | null;
  buyer: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
};

export async function fetchSellerReviews(
  sellerId: string,
): Promise<SellerReview[]> {
  const { data, error } = await supabase
    .from("seller_reviews")
    .select(
      `
      id,
      transaction_id,
      buyer_id,
      seller_id,
      rating,
      comment,
      created_at,
      listing_title,
      listing_image,
      buyer:profiles!seller_reviews_buyer_id_fkey(
        full_name,
        avatar_url
      )
    `,
    )
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as unknown as SellerReview[];
}

export async function submitSellerReview(
  transactionId: string,
  rating: number,
  comment: string,
): Promise<void> {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Rating mesti antara 1 hingga 5.");
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;

  const user = authData.user;

  if (!user) throw new Error("Sila log masuk dahulu.");

  const { data: transaction, error: transactionError } = await supabase
    .from("transactions")
    .select("id, listing_id, buyer_id, seller_id, status")
    .eq("id", transactionId)
    .single();

  if (transactionError) throw transactionError;

  if (transaction.buyer_id !== user.id) {
    throw new Error("Hanya buyer boleh memberi review.");
  }

  if (transaction.status !== "completed") {
    throw new Error("Review hanya dibenarkan selepas transaksi selesai.");
  }

  const { data: listing, error: listingError } = await supabase
    .from("listings")
    .select("title, images")
    .eq("id", transaction.listing_id)
    .single();

  if (listingError) throw listingError;

  const { error } = await supabase.from("seller_reviews").insert({
    transaction_id: transaction.id,
    buyer_id: transaction.buyer_id,
    seller_id: transaction.seller_id,
    rating,
    comment: comment.trim() || null,
    listing_title: listing.title,
    listing_image: listing.images?.[0] ?? null,
  });

  if (error) throw error;
}

export async function hasReviewedTransaction(
  transactionId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("seller_reviews")
    .select("id")
    .eq("transaction_id", transactionId)
    .maybeSingle();

  if (error) throw error;

  return !!data;
}

export type ProductReview = {
  id: string;
  transaction_id: string;
  listing_id: string;
  buyer_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  buyer?: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
};

export type ProductRatingSummary = {
  average: number;
  count: number;
};

export async function fetchProductRating(
  listingId: string,
): Promise<ProductRatingSummary> {
  const { data, error } = await supabase
    .from("product_reviews")
    .select("rating")
    .eq("listing_id", listingId);

  if (error) throw error;

  const reviews = data ?? [];
  const count = reviews.length;
  const average = count
    ? reviews.reduce((total, review) => total + review.rating, 0) / count
    : 0;

  return { average, count };
}

export async function fetchProductReviews(
  listingId: string,
): Promise<ProductReview[]> {
  const { data, error } = await supabase
    .from("product_reviews")
    .select(
      `
      id,
      transaction_id,
      listing_id,
      buyer_id,
      rating,
      comment,
      created_at,
      buyer:profiles!product_reviews_buyer_id_fkey(
        full_name,
        avatar_url
      )
    `,
    )
    .eq("listing_id", listingId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as unknown as ProductReview[];
}

export async function hasReviewedProductTransaction(
  transactionId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("product_reviews")
    .select("id")
    .eq("transaction_id", transactionId)
    .maybeSingle();

  if (error) throw error;

  return !!data;
}

export async function submitProductReview(
  transactionId: string,
  rating: number,
  comment: string,
): Promise<void> {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Rating mesti antara 1 hingga 5.");
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;

  const user = authData.user;

  if (!user) throw new Error("Sila log masuk dahulu.");

  const { data: transaction, error: transactionError } = await supabase
    .from("transactions")
    .select("id, listing_id, buyer_id, status")
    .eq("id", transactionId)
    .single();

  if (transactionError) throw transactionError;

  if (transaction.buyer_id !== user.id) {
    throw new Error("Hanya buyer boleh memberi product review.");
  }

  if (transaction.status !== "completed") {
    throw new Error("Review hanya dibenarkan selepas transaksi selesai.");
  }

  const { error } = await supabase.from("product_reviews").insert({
    transaction_id: transaction.id,
    listing_id: transaction.listing_id,
    buyer_id: transaction.buyer_id,
    rating,
    comment: comment.trim() || null,
  });

  if (error) throw error;
}
