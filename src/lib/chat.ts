import { supabase } from "@/lib/supabase";

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  image_path: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
  message_type: "text" | "image" | "product_inquiry";
  listing_id: string | null;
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
  status: string;
  stock_quantity: number;
  reserved_quantity: number;
  listing_type: "stock" | "used";
} | null;

export type ConversationListing = NonNullable<ListingLite>;

export type ConversationSummary = {
  id: string;
  buyer_id: string;
  seller_id: string;
  last_message: string | null;
  last_message_at: string;
  listing: ListingLite;
  buyer: PersonLite | null;
  seller: PersonLite | null;
  conversation_listings: { listing_id: string }[];
};

export type CodOrderRequestItem = {
  id: string;
  request_id: string;
  listing_id: string;
  listing_title: string;
  quantity: number;
  unit_price: number;
  created_at: string;
};

export type CodOrderRequest = {
  id: string;
  conversation_id: string;
  buyer_id: string;
  seller_id: string;
  status: "pending" | "accepted" | "rejected" | "cancelled";
  transaction_id: string | null;
  handover_method: "seller_delivery" | "meetup" | null;
  general_location: string | null;
  created_at: string;
  updated_at: string;
  responded_at: string | null;
  items: CodOrderRequestItem[];
};

export type CodTransactionItem = {
  id: string;
  transaction_id: string;
  listing_id: string;
  listing_title: string;
  quantity: number;
  unit_price: number;
  image_url: string | null;
  created_at: string;
};

export type CodTransactionHandover = {
  transaction_id: string;
  handover_method: "seller_delivery" | "meetup";
  recipient_name: string | null;
  phone: string | null;
  campus: string | null;
  block: string | null;
  room: string | null;
  additional_instructions: string | null;
  meetup_location: string | null;
  meetup_instructions: string | null;
  created_at: string;
};

export type CodProposalItemInput = {
  listing_id: string;
  quantity: number;
};

export type CodHandoverInput =
  | {
      method: "seller_delivery";
      general_location: string;
      address_id: string;
    }
  | {
      method: "meetup";
      general_location: string;
      meetup_location: string;
      meetup_instructions?: string | null;
    };

const PERSON = "full_name, avatar_url, is_student_verified";

const SELECT = `id, buyer_id, seller_id, last_message, last_message_at,
    listing:listings!conversations_listing_id_fkey(
      id, title, price, images, deleted_at, status, stock_quantity, reserved_quantity, listing_type
    ),
    conversation_listings(listing_id),
    buyer:profiles!conversations_buyer_id_fkey(${PERSON}),
    seller:profiles!conversations_seller_id_fkey(${PERSON})`;

const MESSAGE_SELECT =
  "id, conversation_id, sender_id, body, created_at, read_at, image_path, deleted_at, deleted_by, message_type, listing_id";

export async function getOrCreateConversation(
  listingId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("get_or_create_conversation", {
    p_listing_id: listingId,
  });

  if (error) throw error;
  return data as string;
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
      `and(buyer_id.eq.${user.id},buyer_deleted_at.is.null,buyer_conversation_deleted_at.is.null),and(seller_id.eq.${user.id},seller_deleted_at.is.null,seller_conversation_deleted_at.is.null)`,
    )
    .order("last_message_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as ConversationSummary[];
}

export async function fetchHiddenConversations(): Promise<
  ConversationSummary[]
> {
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
      `and(buyer_id.eq.${user.id},buyer_deleted_at.not.is.null,buyer_conversation_deleted_at.is.null),and(seller_id.eq.${user.id},seller_deleted_at.not.is.null,seller_conversation_deleted_at.is.null)`,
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

export async function fetchConversationListings(
  conversationId: string,
): Promise<ConversationListing[]> {
  const { data, error } = await supabase
    .from("conversation_listings")
    .select(
      `
        listing:listings!conversation_listings_listing_id_fkey(
          id,
          title,
          price,
          images,
          deleted_at,
          status,
          stock_quantity,
          reserved_quantity,
          listing_type
        )
      `,
    )
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? [])
    .flatMap((row) => row.listing ?? [])
    .filter((listing): listing is ConversationListing => listing != null);
}

export async function hideConversation(conversationId: string): Promise<void> {
  const { error } = await supabase.rpc("hide_conversation", {
    p_conversation_id: conversationId,
  });

  if (error) throw error;
}

export async function unhideConversation(conversationId: string) {
  const { error } = await supabase.rpc("unhide_conversation", {
    p_conversation_id: conversationId,
  });

  if (error) throw error;
}

export async function deleteConversation(
  conversationId: string,
): Promise<void> {
  const { error } = await supabase.rpc("delete_conversation", {
    p_conversation_id: conversationId,
  });

  if (error) throw error;
}

export async function fetchCodOrderRequests(
  conversationId: string,
): Promise<CodOrderRequest[]> {
  const { data, error } = await supabase
    .from("cod_order_requests")
    .select(
      `
        *,
        items:cod_order_request_items(*)
      `,
    )
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as CodOrderRequest[];
}

export async function saveCodOrderRequest(
  conversationId: string,
  items: CodProposalItemInput[],
  requestId?: string,
  handover?: CodHandoverInput,
): Promise<string> {
  if (!handover) {
    throw new Error("Please select a COD handover method.");
  }

  const { data, error } = await supabase.rpc("save_cod_order_request", {
    p_conversation_id: conversationId,
    p_items: items,
    p_request_id: requestId ?? null,
    p_handover: handover,
  });

  if (error) throw error;
  return data as string;
}

export async function cancelCodOrderRequest(requestId: string): Promise<void> {
  const { error } = await supabase.rpc("cancel_cod_order_request", {
    p_request_id: requestId,
  });

  if (error) throw error;
}

export async function rejectCodOrderRequest(requestId: string): Promise<void> {
  const { error } = await supabase.rpc("reject_cod_order_request", {
    p_request_id: requestId,
  });

  if (error) throw error;
}

export async function acceptCodOrderRequest(
  requestId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("accept_cod_order_request", {
    p_request_id: requestId,
  });

  if (error) throw error;
  return data as string;
}

export async function fetchCodTransactionItems(
  transactionId: string,
): Promise<CodTransactionItem[]> {
  const { data, error } = await supabase
    .from("transaction_items")
    .select("*")
    .eq("transaction_id", transactionId)
    .order("created_at", { ascending: true });

  if (error) throw error;

  return (data ?? []) as CodTransactionItem[];
}

export async function fetchCodTransactionHandover(
  transactionId: string,
): Promise<CodTransactionHandover | null> {
  const { data, error } = await supabase
    .from("transaction_handover_details")
    .select("*")
    .eq("transaction_id", transactionId)
    .maybeSingle();

  if (error) throw error;

  return data as CodTransactionHandover | null;
}

export function calculateCodOrderTotal(
  items: Pick<CodOrderRequestItem, "quantity" | "unit_price">[],
): number {
  return items.reduce(
    (total, item) => total + item.quantity * Number(item.unit_price),
    0,
  );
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
      message_type: "text",
    })
    .select(MESSAGE_SELECT)
    .single();

  if (error) throw error;
  return data as Message;
}

export async function sendProductInquiryMessage(
  conversationId: string,
  listingId: string,
) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Authentication required");

  // Elakkan inquiry berganda untuk listing yang sama dalam conversation ini.
  const { data: existing, error: existingError } = await supabase
    .from("messages")
    .select("id")
    .eq("conversation_id", conversationId)
    .eq("sender_id", user.id)
    .eq("message_type", "product_inquiry")
    .eq("listing_id", listingId)
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();

  if (existingError) throw existingError;
  if (existing) return null;

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      body: "Product inquiry",
      message_type: "product_inquiry",
      listing_id: listingId,
    })
    .select(MESSAGE_SELECT)
    .single();

  if (error) throw error;
  return data as Message;
}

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
      message_type: "image",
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

export async function deleteMessage(messageId: string): Promise<void> {
  const { error } = await supabase.rpc("delete_message", {
    p_message_id: messageId,
  });

  if (error) throw error;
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
  listing: {
    id: string;
    title: string;
  } | null;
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
    .select("*, listing:listings(id, title)")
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
    .select("*, listing:listings(id, title)")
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
  listingId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("create_cod_transaction", {
    p_conversation_id: conversationId,
    p_listing_id: listingId,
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

export type CodTransactionHandoverProof = {
  id: string;
  transaction_id: string;
  uploaded_by: string;
  storage_path: string;
  created_at: string;
};

export async function fetchCodTransactionHandoverProof(
  transactionId: string,
): Promise<CodTransactionHandoverProof | null> {
  const { data, error } = await supabase
    .from("transaction_handover_proofs")
    .select("*")
    .eq("transaction_id", transactionId)
    .maybeSingle();

  if (error) throw error;

  return data as CodTransactionHandoverProof | null;
}

export async function saveCodTransactionHandoverProof(
  transactionId: string,
  uploadedBy: string,
  storagePath: string,
): Promise<CodTransactionHandoverProof> {
  const { data, error } = await supabase
    .from("transaction_handover_proofs")
    .insert({
      transaction_id: transactionId,
      uploaded_by: uploadedBy,
      storage_path: storagePath,
    })
    .select("*")
    .single();

  if (error) throw error;

  return data as CodTransactionHandoverProof;
}

export async function replaceCodTransactionHandoverProof(
  transactionId: string,
  uploadedBy: string,
  storagePath: string,
): Promise<CodTransactionHandoverProof> {
  const { data, error } = await supabase
    .from("transaction_handover_proofs")
    .update({
      storage_path: storagePath,
      created_at: new Date().toISOString(),
    })
    .eq("transaction_id", transactionId)
    .eq("uploaded_by", uploadedBy)
    .select("*")
    .single();

  if (error) throw error;

  return data as CodTransactionHandoverProof;
}

export async function deleteCodTransactionHandoverProof(
  transactionId: string,
  uploadedBy: string,
): Promise<string> {
  const { data, error } = await supabase
    .from("transaction_handover_proofs")
    .delete()
    .eq("transaction_id", transactionId)
    .eq("uploaded_by", uploadedBy)
    .select("storage_path")
    .single();

  if (error) throw error;

  return data.storage_path as string;
}
