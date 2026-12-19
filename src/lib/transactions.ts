import type { CodTransaction } from "@/lib/chat";
import { fetchListing } from "@/lib/listings";
import { supabase } from "@/lib/supabase";
import type { ListingDetail } from "@/types/listing";

export type PurchaseDetailsData = CodTransaction & {
  listing: ListingDetail;
};

export async function fetchMyPurchases(): Promise<CodTransaction[]> {
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Sila log masuk dahulu.");

  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("buyer_id", authData.user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as CodTransaction[];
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
