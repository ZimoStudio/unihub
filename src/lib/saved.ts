import { supabase } from "@/lib/supabase";
import { Listing } from "@/types/listing";

export type SavedTable = "favorites" | "cart_items";

export const CART_LIMIT = 20;

export async function fetchSavedIds(table: SavedTable): Promise<string[]> {
  const { data, error } = await supabase.from(table).select("listing_id");
  if (error) throw error;
  return (data ?? []).map((r) => r.listing_id as string);
}

export async function addSaved(
  table: SavedTable,
  userId: string,
  listingId: string,
) {
  const { error } = await supabase
    .from(table)
    .insert({ user_id: userId, listing_id: listingId });
  if (error && error.code !== "23505") throw error; // sudah disimpan: abaikan
}

export async function removeSaved(
  table: SavedTable,
  userId: string,
  listingId: string,
) {
  const { error } = await supabase
    .from(table)
    .delete()
    .eq("user_id", userId)
    .eq("listing_id", listingId);
  if (error) throw error;
}

// Listing yang tak lagi kelihatan (sold, tersembunyi) pulang sebagai null dan ditapis
export async function fetchFavorites(): Promise<Listing[]> {
  const { data, error } = await supabase
    .from("favorites")
    .select(
      "created_at, listing:listings(id, title, price, images, thumbnail_images, condition, location, created_at, seller_id, seller:profiles!listings_seller_id_fkey(full_name, avatar_url, is_student_verified, university))",
    )
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r: any) => r.listing).filter(Boolean) as Listing[];
}

export type CartListing = {
  id: string;
  title: string;
  price: number;
  images: string[];
  thumbnail_images: string[];
  seller_id: string;
  seller: { full_name: string | null; avatar_url: string | null } | null;
};

export type CartRow = { listing_id: string; listing: CartListing | null };

export async function fetchCart(): Promise<CartRow[]> {
  const { data, error } = await supabase
    .from("cart_items")
    .select(
      "listing_id, listing:listings(id, title, price, images, thumbnail_images, seller_id, seller:profiles!listings_seller_id_fkey(full_name, avatar_url))",
    )
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as CartRow[];
}
