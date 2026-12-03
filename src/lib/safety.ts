import { supabase } from "@/lib/supabase";

export type ReportReason =
  | "spam"
  | "scam"
  | "inappropriate"
  | "harassment"
  | "other";

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: "spam", label: "Spam" },
  { value: "scam", label: "Scam or fraud" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "harassment", label: "Harassment" },
  { value: "other", label: "Something else" },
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
