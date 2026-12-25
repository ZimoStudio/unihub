import type { CodTransaction, CodTransactionItem } from "@/lib/chat";
import { fetchListing } from "@/lib/listings";
import { supabase } from "@/lib/supabase";
import type { ListingDetail } from "@/types/listing";

export type PurchaseDetailsData = CodTransaction & {
  listing: ListingDetail;
};

export type MyPurchase = CodTransaction & {
  items: CodTransactionItem[];
};

export async function fetchMyPurchases(): Promise<MyPurchase[]> {
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Sila log masuk dahulu.");

  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("buyer_id", authData.user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const transactions = (data ?? []) as CodTransaction[];

  if (transactions.length === 0) return [];

  const transactionIds = transactions.map((item) => item.id);

  const { data: transactionItems, error: itemsError } = await supabase
    .from("transaction_items")
    .select("*")
    .in("transaction_id", transactionIds)
    .order("created_at", { ascending: true });

  if (itemsError) throw itemsError;

  const itemsMap = new Map<string, CodTransactionItem[]>();

  for (const item of (transactionItems ?? []) as CodTransactionItem[]) {
    const existing = itemsMap.get(item.transaction_id) ?? [];
    existing.push(item);
    itemsMap.set(item.transaction_id, existing);
  }

  return transactions.map((transaction) => ({
    ...transaction,
    items: itemsMap.get(transaction.id) ?? [],
  }));
}

export async function fetchMySales(): Promise<CodTransaction[]> {
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Sila log masuk dahulu.");

  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("seller_id", authData.user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as CodTransaction[];
}

export async function fetchPurchaseDetails(
  transactionId: string,
): Promise<PurchaseDetailsData> {
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Sila log masuk dahulu.");

  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", transactionId)
    .eq("buyer_id", authData.user.id)
    .single();

  if (error) throw error;

  const listing = await fetchListing(data.listing_id);

  return {
    ...(data as CodTransaction),
    listing,
  };
}
