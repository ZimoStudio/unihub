export type Listing = {
  id: string;
  title: string;
  price: number;
  images: string[];
  seller_id: string;
  condition: "new" | "like_new" | "used";
  location: string | null;
  created_at: string;
  seller: {
    full_name: string | null;
    is_student_verified: boolean;
  } | null;
};

export type ListingDetail = {
  id: string;
  title: string;
  description: string | null;
  price: number;
  images: string[];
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
};
