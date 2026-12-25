import { supabase } from "@/lib/supabase";

export type UserAddress = {
  id: string;
  user_id: string;
  label: string;
  recipient_name: string;
  phone: string;
  campus: string;
  block: string | null;
  room: string | null;
  additional_instructions: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type AddressInput = {
  label: string;
  recipient_name: string;
  phone: string;
  campus: string;
  block?: string | null;
  room?: string | null;
  additional_instructions?: string | null;
};

export async function fetchUserAddresses(): Promise<UserAddress[]> {
  const { data, error } = await supabase
    .from("user_addresses")
    .select("*")
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as UserAddress[];
}

export async function saveUserAddress(
  input: AddressInput,
  addressId?: string,
): Promise<UserAddress> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("You must be signed in.");

  const payload = {
    label: input.label.trim(),
    recipient_name: input.recipient_name.trim(),
    phone: input.phone.trim(),
    campus: input.campus.trim(),
    block: input.block?.trim() || null,
    room: input.room?.trim() || null,
    additional_instructions: input.additional_instructions?.trim() || null,
  };

  if (addressId) {
    const { data, error } = await supabase
      .from("user_addresses")
      .update(payload)
      .eq("id", addressId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error) throw error;
    return data as UserAddress;
  }

  const { data: existing, error: fetchError } = await supabase
    .from("user_addresses")
    .select("id")
    .eq("user_id", user.id)
    .limit(1);

  if (fetchError) throw fetchError;

  const shouldBeDefault = !existing || existing.length === 0;

  const { data, error } = await supabase
    .from("user_addresses")
    .insert({
      ...payload,
      user_id: user.id,
      is_default: shouldBeDefault,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as UserAddress;
}

export async function setDefaultUserAddress(addressId: string): Promise<void> {
  const { error } = await supabase.rpc("set_default_user_address", {
    p_address_id: addressId,
  });

  if (error) throw error;
}

export async function deleteUserAddress(addressId: string): Promise<void> {
  const { data: target, error: targetError } = await supabase
    .from("user_addresses")
    .select("is_default")
    .eq("id", addressId)
    .single();

  if (targetError) throw targetError;

  const { error } = await supabase
    .from("user_addresses")
    .delete()
    .eq("id", addressId);

  if (error) throw error;

  if (target.is_default) {
    const { data: remaining, error: remainingError } = await supabase
      .from("user_addresses")
      .select("id")
      .order("created_at", { ascending: false })
      .limit(1);

    if (remainingError) throw remainingError;

    if (remaining && remaining.length > 0) {
      await setDefaultUserAddress(remaining[0].id);
    }
  }
}
