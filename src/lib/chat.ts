import { supabase } from "@/lib/supabase";

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  image_path: string | null;
  image_url?: string | null;
};

type PersonLite = {
  full_name: string | null;
  avatar_url: string | null;
  is_student_verified: boolean;
};

type ListingLite = {
  id: string;
  title: string;
  price: number;
  images: string[];
  deleted_at: string | null;
} | null;

export type ConversationSummary = {
  id: string;
  buyer_id: string;
  seller_id: string;
  last_message: string | null;
  last_message_at: string;
  listing: ListingLite;
  buyer: PersonLite | null;
  seller: PersonLite | null;
};

const PERSON = "full_name, avatar_url, is_student_verified";

const SELECT = `id, buyer_id, seller_id, last_message, last_message_at,
  listing:listings(id, title, price, images, deleted_at),
  buyer:profiles!conversations_buyer_id_fkey(${PERSON}),
  seller:profiles!conversations_seller_id_fkey(${PERSON})`;

const MESSAGE_SELECT =
  "id, conversation_id, sender_id, body, created_at, read_at, image_path";

export async function getOrCreateConversation(
  listingId: string,
  sellerId: string,
  buyerId: string,
) {
  const existing = await supabase
    .from("conversations")
    .select("id")
    .eq("listing_id", listingId)
    .eq("buyer_id", buyerId)
    .maybeSingle();

  if (existing.error) throw existing.error;
  if (existing.data) return existing.data.id as string;

  const created = await supabase
    .from("conversations")
    .insert({
      listing_id: listingId,
      buyer_id: buyerId,
      seller_id: sellerId,
    })
    .select("id")
    .single();

  if (created.error) throw created.error;
  return created.data.id as string;
}

export async function fetchConversations(): Promise<ConversationSummary[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("User not authenticated");

  const { data, error } = await supabase
    .from("conversations")
    .select(SELECT)
    .not("last_message", "is", null)
    .or(
      `and(buyer_id.eq.${user.id},buyer_deleted_at.is.null),and(seller_id.eq.${user.id},seller_deleted_at.is.null)`,
    )
    .order("last_message_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as ConversationSummary[];
}

export async function fetchConversation(
  id: string,
): Promise<ConversationSummary> {
  const { data, error } = await supabase
    .from("conversations")
    .select(SELECT)
    .eq("id", id)
    .single();

  if (error) throw error;
  return data as unknown as ConversationSummary;
}

export async function hideConversation(conversationId: string): Promise<void> {
  const { error } = await supabase.rpc("hide_conversation", {
    p_conversation_id: conversationId,
  });

  if (error) throw error;
}

export async function fetchUnreadCounts(
  userId: string,
): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from("messages")
    .select("conversation_id")
    .is("read_at", null)
    .neq("sender_id", userId);

  if (error) throw error;

  const counts: Record<string, number> = {};

  for (const row of data ?? []) {
    counts[row.conversation_id] = (counts[row.conversation_id] ?? 0) + 1;
  }

  return counts;
}

// Disusun dari terbaru ke lama (untuk FlatList inverted)
export async function fetchMessages(
  conversationId: string,
): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select(MESSAGE_SELECT)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []) as Message[];
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  body: string,
): Promise<Message> {
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      body,
    })
    .select(MESSAGE_SELECT)
    .single();

  if (error) throw error;
  return data as Message;
}

// Hantar mesej gambar. "[Photo]" digunakan sebagai preview dalam inbox.
export async function sendImageMessage(
  conversationId: string,
  senderId: string,
  imagePath: string,
): Promise<Message> {
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      body: "[Photo]",
      image_path: imagePath,
    })
    .select(MESSAGE_SELECT)
    .single();

  if (error) throw error;
  return data as Message;
}

export async function markConversationRead(conversationId: string) {
  await supabase.rpc("mark_conversation_read", {
    conv_id: conversationId,
  });
}

export type CodTransaction = {
  id: string;
  conversation_id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  quantity: number;
  seller_confirmed_at: string | null;
  buyer_confirmed_at: string | null;
  status: "pending" | "completed" | "disputed" | "needs_review" | "expired";
  completed_at: string | null;
  created_at: string;
};

export type TransactionReportCategory =
  | "payment"
  | "handover"
  | "item"
  | "communication"
  | "other";

export async function submitTransactionReport(
  transactionId: string,
  category: TransactionReportCategory,
  details: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("submit_transaction_report", {
    p_transaction_id: transactionId,
    p_category: category,
    p_details: details.trim(),
  });

  if (error) throw error;
  return data as string;
}

export async function fetchCodTransactions(
  conversationId: string,
): Promise<CodTransaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as CodTransaction[];
}

export async function fetchCodTransaction(
  conversationId: string,
): Promise<CodTransaction | null> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("conversation_id", conversationId)
    .in("status", ["pending", "needs_review"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data as CodTransaction | null;
}

export async function createCodTransaction(
  conversationId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("create_cod_transaction", {
    p_conversation_id: conversationId,
  });

  if (error) throw error;
  return data as string;
}

export async function confirmCodHandover(transactionId: string): Promise<void> {
  const { error } = await supabase.rpc("confirm_cod_handover", {
    p_transaction_id: transactionId,
  });

  if (error) throw error;
}

export async function confirmCodReceipt(transactionId: string): Promise<void> {
  const { error } = await supabase.rpc("confirm_cod_receipt", {
    p_transaction_id: transactionId,
  });

  if (error) throw error;
}
