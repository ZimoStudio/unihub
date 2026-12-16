import { deleteListingImages } from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import { Listing, ListingDetail } from "@/types/listing";

export async function fetchListings(opts?: {
  search?: string;
  categoryId?: number | null;
}): Promise<Listing[]> {
  let query = supabase
    .from("listings")
    .select(
      "id, title, price, images, condition, location, created_at, seller:profiles!listings_seller_id_fkey(full_name, avatar_url, is_student_verified, university)",
    )
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(50);

  const term = opts?.search?.trim();
  if (term) {
    // Buang aksara khas supaya tak ganggu corak carian
    const safe = term.replace(/[%_,()]/g, " ");
    query = query.ilike("title", `%${safe}%`);
  }
  if (opts?.categoryId) {
    query = query.eq("category_id", opts.categoryId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as Listing[];
}

export async function fetchListing(id: string): Promise<ListingDetail> {
  const { data, error } = await supabase
    .from("listings")
    .select(
      "id, title, description, price, images, condition, location, status, created_at, seller_id, category_id, category:categories(name), seller:profiles!listings_seller_id_fkey(full_name, avatar_url, is_student_verified, university)",
    )
    .eq("id", id)
    .single();

  if (error) throw error;
  return data as unknown as ListingDetail;
}

export type Category = { id: number; name: string; icon: string | null };

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, icon")
    .order("id");
  if (error) throw error;
  return data ?? [];
}

export async function createListing(input: {
  sellerId: string;
  title: string;
  description: string;
  price: number;
  categoryId: number;
  condition: "new" | "like_new" | "used";
  location: string;
  images: string[];
}) {
  const { error } = await supabase.from("listings").insert({
    seller_id: input.sellerId,
    title: input.title,
    description: input.description || null,
    price: input.price,
    category_id: input.categoryId,
    condition: input.condition,
    location: input.location || null,
    images: input.images,
  });
  if (error) throw error;
}

export async function updateListing(
  id: string,
  input: {
    title: string;
    description: string;
    price: number;
    categoryId: number;
    condition: "new" | "like_new" | "used";
    location: string;
    images: string[];
  },
) {
  const { data, error } = await supabase
    .from("listings")
    .update({
      title: input.title,
      description: input.description || null,
      price: input.price,
      category_id: input.categoryId,
      condition: input.condition,
      location: input.location || null,
      images: input.images,
    })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  // RLS menolak senyap jika bukan pemilik: 0 baris dikemas kini
  if (!data?.length) throw new Error("Could not update this listing");
}

export type MyProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  student_email: string | null;
  university: string | null;
  is_student_verified: boolean;
  created_at: string;
};

export type MyListing = {
  id: string;
  title: string;
  price: number;
  images: string[];
  status: "active" | "sold" | "hidden";
  created_at: string;
};

export async function fetchMyProfile(): Promise<MyProfile> {
  const { data, error } = await supabase.rpc("get_my_profile").single();
  if (error) throw error;
  return data as MyProfile;
}

export async function fetchMyListings(userId: string): Promise<MyListing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select("id, title, price, images, status, created_at")
    .eq("seller_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as MyListing[];
}

export async function setListingStatus(id: string, status: "active" | "sold") {
  const { error } = await supabase
    .from("listings")
    .update({ status })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteListing(id: string, images: string[]) {
  const { error } = await supabase.from("listings").delete().eq("id", id);
  if (error) throw error;
  // Gambar dipadam selepas baris berjaya dipadam; kegagalan di sini tak kritikal
  await deleteListingImages(images).catch(() => {});
}

export async function updateMyProfile(
  userId: string,
  input: { full_name: string; phone: string | null; avatar_url?: string },
) {
  const { error } = await supabase
    .from("profiles")
    .update(input)
    .eq("id", userId);
  if (error) throw error;
}
