export type ListingType = "used" | "stock";

export type Listing = {
  // Semua property
  id: string;
  title: string;
  price: number;
  images: string[];
  thumbnail_images: string[];
  seller_id: string;
  condition: "new" | "like_new" | "used";
  location: string | null;
  created_at: string;
  listing_type: ListingType;
  stock_quantity: number;
  reserved_quantity: number;

  product_rating_average?: number;
  product_review_count?: number;

  // Seller
  seller: {
    full_name: string | null;
    avatar_url: string | null;
    is_student_verified: boolean;
    university: string | null;
  } | null;
};

export type ListingDetail = {
  id: string;
  title: string;
  description: string | null;
  price: number;
  images: string[];
  thumbnail_images: string[];
  condition: "new" | "like_new" | "used";
  location: string | null;
  status: "active" | "sold" | "hidden";
  created_at: string;
  seller_id: string;
  category: { name: string } | null;
  category_id: number | null;
  seller: {
    full_name: string | null;
    avatar_url: string | null;
    is_student_verified: boolean;
    university: string | null;
  } | null;
  listing_type: ListingType;
  stock_quantity: number;
  reserved_quantity: number;
};
