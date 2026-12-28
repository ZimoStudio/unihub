import { supabase } from "@/lib/supabase";
import { Listing, ListingDetail } from "@/types/listing";

export async function fetchListings(opts?: {
  search?: string;
  categoryId?: number | null;
}): Promise<Listing[]> {
  let query = supabase
    .from("listings")
    .select(
      "id, title, price, images, thumbnail_images, condition, location, created_at, seller_id, listing_type, stock_quantity, reserved_quantity, seller:profiles!listings_seller_id_fkey(full_name, avatar_url, is_student_verified, university)",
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
      "id, title, description, price, images, thumbnail_images, condition, location, status, created_at, seller_id, category_id, listing_type, stock_quantity, reserved_quantity, category:categories(name), seller:profiles!listings_seller_id_fkey(full_name, avatar_url, is_student_verified, university)",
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
  thumbnailImages?: string[];
  listingType: "used" | "stock";
  stockQuantity: number;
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
    thumbnail_images: input.thumbnailImages ?? [],
    listing_type: input.listingType,
    stock_quantity: input.listingType === "used" ? 1 : input.stockQuantity,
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
    thumbnailImages?: string[];
    listingType: "used" | "stock";
    stockQuantity: number;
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
      ...(input.thumbnailImages !== undefined
        ? { thumbnail_images: input.thumbnailImages }
        : {}),
      listing_type: input.listingType,
      stock_quantity: input.listingType === "used" ? 1 : input.stockQuantity,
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
  about_me: string | null;
};

export type MyListing = {
  id: string;
  title: string;
  price: number;
  images: string[];
  thumbnail_images: string[];
  status: "active" | "sold" | "hidden";
  listing_type: "used" | "stock";
  has_completed_sale: boolean;
  created_at: string;
};

export async function fetchMyProfile(): Promise<MyProfile> {
  const { data, error } = await supabase.rpc("get_my_profile_v2").single();
  if (error) throw error;
  return data as MyProfile;
}

export async function fetchMyListings(userId: string): Promise<MyListing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select(
      "id, title, price, images, thumbnail_images, status, listing_type, created_at",
    )
    .eq("seller_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const rows = data ?? [];
  if (rows.length === 0) return [];

  const listingIds = rows.map((item) => item.id);

  const { data: completedTransactions, error: transactionError } =
    await supabase
      .from("transactions")
      .select("listing_id")
      .in("listing_id", listingIds)
      .eq("status", "completed");

  if (transactionError) throw transactionError;

  const completedListingIds = new Set(
    (completedTransactions ?? []).map((transaction) => transaction.listing_id),
  );

  return rows.map((item) => ({
    ...item,
    listing_type: item.listing_type as "used" | "stock",
    has_completed_sale: completedListingIds.has(item.id),
  })) as MyListing[];
}

export async function setListingStatus(id: string, status: "active" | "sold") {
  const { error } = await supabase
    .from("listings")
    .update({ status })
    .eq("id", id);
  if (error) throw error;
}

export async function restockListing(
  id: string,
  quantity: number,
): Promise<number> {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error("Restock quantity must be a positive whole number");
  }

  const { data, error } = await supabase.rpc("restock_stock_listing", {
    p_listing_id: id,
    p_quantity: quantity,
  });

  if (error) throw error;
  return Number(data);
}

export async function deleteListing(id: string) {
  const { error } = await supabase.rpc("soft_delete_listing", {
    p_listing_id: id,
  });

  if (error) throw error;
}

export async function updateMyProfile(
  userId: string,
  input: {
    full_name: string;
    phone: string | null;
    about_me: string | null;
    avatar_url?: string;
  },
) {
  const { error } = await supabase
    .from("profiles")
    .update(input)
    .eq("id", userId);

  if (error) throw error;
}

export type SortKey = "newest" | "price_asc" | "price_desc";
export type Condition = "new" | "like_new" | "used";

export type BrowseFilters = {
  search?: string;
  categoryId?: number | null;
  sort: SortKey;
  minPrice?: number | null;
  maxPrice?: number | null;
  conditions: Condition[];
  location?: string;
};

export const BROWSE_PAGE_SIZE = 20;

const CARD_SELECT =
  "id, title, price, images, thumbnail_images, condition, location, created_at, seller_id, listing_type, stock_quantity, reserved_quantity, seller:profiles!listings_seller_id_fkey(full_name, avatar_url, is_student_verified, university)";

type ProductRatingRow = {
  listing_id: string;
  average_rating: number | string;
  review_count: number | string;
};

type ProductRatingValue = {
  average: number;
  count: number;
};

async function attachProductRatings(listings: Listing[]): Promise<Listing[]> {
  if (listings.length === 0) return listings;

  const listingIds = listings.map((item) => item.id);

  const { data, error } = await supabase.rpc("get_product_rating_summaries", {
    p_listing_ids: listingIds,
  });

  if (error) throw error;

  const ratingRows = (data ?? []) as ProductRatingRow[];

  const ratingMap = new Map<string, ProductRatingValue>(
    ratingRows.map((rating) => [
      rating.listing_id,
      {
        average: Number(rating.average_rating),
        count: Number(rating.review_count),
      },
    ]),
  );

  return listings.map((item) => {
    const rating = ratingMap.get(item.id);

    return {
      ...item,
      product_rating_average: rating?.average ?? 0,
      product_review_count: rating?.count ?? 0,
    };
  });
}

export async function fetchFreshListings(): Promise<Listing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select(CARD_SELECT)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) throw error;

  return attachProductRatings((data ?? []) as unknown as Listing[]);
}

export async function fetchPopularListings(): Promise<Listing[]> {
  // Ambil transaksi yang telah selesai.
  const { data: transactions, error: transactionError } = await supabase
    .from("transactions")
    .select("listing_id, quantity")
    .eq("status", "completed");

  if (transactionError) throw transactionError;

  // Jumlahkan unit terjual mengikut listing.
  const salesMap = new Map<string, number>();

  for (const transaction of transactions ?? []) {
    const listingId = transaction.listing_id;
    const quantity = Number(transaction.quantity ?? 0);

    if (!listingId || quantity <= 0) continue;

    salesMap.set(listingId, (salesMap.get(listingId) ?? 0) + quantity);
  }

  const listingIds = [...salesMap.keys()];

  if (listingIds.length === 0) return [];

  // Hanya paparkan listing yang masih aktif.
  const { data, error } = await supabase
    .from("listings")
    .select(CARD_SELECT)
    .eq("status", "active")
    .in("id", listingIds);

  if (error) throw error;

  const listings = await attachProductRatings(
    (data ?? []) as unknown as Listing[],
  );

  // Susunan: unit terjual, review, kemudian tarikh terbaru.
  return listings
    .sort((a, b) => {
      const salesDifference =
        (salesMap.get(b.id) ?? 0) - (salesMap.get(a.id) ?? 0);

      if (salesDifference !== 0) return salesDifference;

      const reviewDifference =
        (b.product_review_count ?? 0) - (a.product_review_count ?? 0);

      if (reviewDifference !== 0) return reviewDifference;

      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    })
    .slice(0, 10);
}

// Buang aksara khas supaya tak ganggu corak carian
const cleanTerm = (s: string) => s.trim().replace(/[%_,()]/g, " ");

export async function browseListings(
  filters: BrowseFilters,
  offset: number,
): Promise<{ items: Listing[]; hasMore: boolean }> {
  let q = supabase.from("listings").select(CARD_SELECT).eq("status", "active");

  const term = filters.search ? cleanTerm(filters.search) : "";
  if (term) q = q.ilike("title", `%${term}%`);
  if (filters.categoryId) q = q.eq("category_id", filters.categoryId);
  if (filters.minPrice != null) q = q.gte("price", filters.minPrice);
  if (filters.maxPrice != null) q = q.lte("price", filters.maxPrice);
  if (filters.conditions.length) q = q.in("condition", filters.conditions);
  const loc = filters.location ? cleanTerm(filters.location) : "";
  if (loc) q = q.ilike("location", `%${loc}%`);

  if (filters.sort === "price_asc") q = q.order("price", { ascending: true });
  else if (filters.sort === "price_desc")
    q = q.order("price", { ascending: false });
  else q = q.order("created_at", { ascending: false });
  q = q.order("id", { ascending: true }); // susunan stabil untuk pagination

  // Ambil satu baris lebih untuk tahu sama ada ada halaman seterusnya
  const { data, error } = await q.range(offset, offset + BROWSE_PAGE_SIZE);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Listing[];
  const pageItems = rows.slice(0, BROWSE_PAGE_SIZE);

  return {
    items: await attachProductRatings(pageItems),
    hasMore: rows.length > BROWSE_PAGE_SIZE,
  };
}

export async function fetchCategoryCounts(): Promise<Record<number, number>> {
  const { data, error } = await supabase.rpc("category_counts");
  if (error) throw error;
  const out: Record<number, number> = {};
  for (const r of data ?? []) out[Number(r.category_id)] = Number(r.total);
  return out;
}

export async function fetchLocationSuggestions(): Promise<
  { location: string; total: number }[]
> {
  const { data, error } = await supabase.rpc("listing_locations");
  if (error) throw error;
  return (data ?? []).map((r: { location: string; total: number }) => ({
    location: r.location,
    total: Number(r.total),
  }));
}
