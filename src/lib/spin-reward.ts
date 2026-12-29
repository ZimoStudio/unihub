import { supabase } from "@/lib/supabase";

export type SpinType = "daily" | "task";

export type SpinRewardStatus = {
  daily_available: boolean;
  task_spins_available: number;
  buyer_points_balance: number;
};

export type SpinRewardResult = {
  spin_id: string;
  spin_type: SpinType;
  reward_points: number;
  created_at: string;
};

export type SpinRewardHistory = {
  id: string;
  spin_type: SpinType;
  reward_points: number;
  created_at: string;
};

export async function fetchSpinRewardStatus(): Promise<SpinRewardStatus> {
  const { data, error } = await supabase.rpc("get_spin_reward_status");

  if (error) throw error;

  return {
    daily_available: Boolean(data?.daily_available),
    task_spins_available: Number(data?.task_spins_available ?? 0),
    buyer_points_balance: Number(data?.buyer_points_balance ?? 0),
  };
}

export async function claimSpinReward(
  spinType: SpinType,
): Promise<SpinRewardResult> {
  const { data, error } = await supabase.rpc("claim_spin_reward", {
    p_spin_type: spinType,
  });

  if (error) throw error;

  return data as SpinRewardResult;
}

export async function fetchSpinRewardHistory(): Promise<SpinRewardHistory[]> {
  const { data, error } = await supabase
    .from("spin_reward_spins")
    .select("id, spin_type, reward_points, created_at")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) throw error;

  return (data ?? []) as SpinRewardHistory[];
}
