import { supabase } from "@/lib/supabase";

export type ReportReason =
  | "spam"
  | "scam"
  | "inappropriate"
  | "harassment"
  | "other";

export const REPORT_REASONS: {
  value: ReportReason;
  label: string;
  description: string;
}[] = [
  {
    value: "spam",
    label: "Spam",
    description: "Repeated, irrelevant or promotional content",
  },
  {
    value: "scam",
    label: "Scam or fraud",
    description: "Fake items, payment outside the app, or phishing",
  },
  {
    value: "inappropriate",
    label: "Inappropriate content",
    description: "Offensive, explicit or prohibited items",
  },
  {
    value: "harassment",
    label: "Harassment",
    description: "Abusive, threatening or unwanted messages",
  },
  {
    value: "other",
    label: "Something else",
    description: "Anything not covered above",
  },
];

export type BlockedUser = {
  blocked_id: string;
  created_at: string;
  profile: { full_name: string | null; avatar_url: string | null } | null;
};

export async function blockUser(blockerId: string, blockedId: string) {
  const { error } = await supabase
    .from("blocks")
    .insert({ blocker_id: blockerId, blocked_id: blockedId });
  if (error && error.code !== "23505") throw error; // sudah di-block: abaikan
}

export async function unblockUser(blockerId: string, blockedId: string) {
  const { error } = await supabase
    .from("blocks")
    .delete()
    .eq("blocker_id", blockerId)
    .eq("blocked_id", blockedId);
  if (error) throw error;
}

export async function fetchBlockedUsers(): Promise<BlockedUser[]> {
  const { data, error } = await supabase
    .from("blocks")
    .select(
      "blocked_id, created_at, profile:profiles!blocks_blocked_id_fkey(full_name, avatar_url)",
    )
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as BlockedUser[];
}

export async function submitReport(input: {
  reporterId: string;
  reportedUserId: string;
  listingId?: string | null;
  reason: ReportReason;
  details?: string;
}): Promise<"sent" | "duplicate"> {
  const { error } = await supabase.from("reports").insert({
    reporter_id: input.reporterId,
    reported_user_id: input.reportedUserId,
    listing_id: input.listingId ?? null,
    reason: input.reason,
    details: input.details?.trim() || null,
  });
  if (error?.code === "23505") return "duplicate";
  if (error) throw error;
  return "sent";
}

export type AdminUserReport = {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  listing_id: string | null;
  reason: ReportReason;
  details: string | null;
  status: "open" | "reviewed" | "dismissed";
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_note: string | null;
};

export async function fetchAdminUserReports(): Promise<AdminUserReport[]> {
  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as AdminUserReport[];
}

export async function updateAdminUserReport(input: {
  reportId: string;
  adminId: string;
  status: "reviewed" | "dismissed";
  adminNote?: string;
}) {
  const { error } = await supabase
    .from("reports")
    .update({
      status: input.status,
      reviewed_by: input.adminId,
      reviewed_at: new Date().toISOString(),
      admin_note: input.adminNote?.trim() || null,
    })
    .eq("id", input.reportId);

  if (error) throw error;
}

export async function moderateListing(
  listingId: string,
  action: "hide" | "restore",
): Promise<"hidden" | "active" | "sold"> {
  const { data, error } = await supabase.rpc("admin_moderate_listing", {
    p_listing_id: listingId,
    p_action: action,
  });

  if (error) throw error;

  return data as "hidden" | "active" | "sold";
}

export type AdminListingStatus = "active" | "sold" | "hidden";

export async function fetchAdminListingStatuses(
  listingIds: string[],
): Promise<Record<string, AdminListingStatus>> {
  const uniqueIds = [...new Set(listingIds.filter(Boolean))];

  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabase.rpc("admin_get_listing_statuses", {
    p_listing_ids: uniqueIds,
  });

  if (error) throw error;

  const rows = (data ?? []) as {
    listing_id: string;
    status: AdminListingStatus;
  }[];

  return Object.fromEntries(rows.map((item) => [item.listing_id, item.status]));
}

export type AdminListingDetails = {
  listing_id: string;
  title: string;
  images: string[] | null;
  thumbnail_images: string[] | null;
  seller_id: string;
};

export async function fetchAdminListingDetails(
  listingIds: string[],
): Promise<Record<string, AdminListingDetails>> {
  const uniqueIds = [...new Set(listingIds.filter(Boolean))];

  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabase
    .from("listings")
    .select("id, title, images, thumbnail_images, seller_id")
    .in("id", uniqueIds);

  if (error) throw error;

  const rows = (data ?? []).map((item) => ({
    listing_id: item.id,
    title: item.title,
    images: item.images,
    thumbnail_images: item.thumbnail_images,
    seller_id: item.seller_id,
  })) as AdminListingDetails[];

  return Object.fromEntries(rows.map((item) => [item.listing_id, item]));
}

export type AdminModerationUser = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  email: string | null;
  student_email: string | null;
  phone: string | null;
  status: "active" | "read_only" | "blocked";
  reason: string | null;
  suspended_until: string | null;
};

export type AdminUserSearchResult = {
  users: AdminModerationUser[];
  has_more: boolean;
  next_offset: number;
};

export async function searchAdminUsers(
  query: string,
  category:
    | "name"
    | "matric"
    | "student_email"
    | "login_email"
    | "phone"
    | "user_id",
  offset = 0,
): Promise<AdminUserSearchResult> {
  const { data, error } = await supabase.functions.invoke(
    "admin-search-users",
    {
      body: { query, category, offset },
    },
  );

  if (error) throw error;

  if (data?.error) {
    throw new Error(data.error);
  }

  return {
    users: (data?.users ?? []) as AdminModerationUser[],
    has_more: data?.has_more ?? false,
    next_offset: data?.next_offset ?? 0,
  };
}
