import {
  beginSignupVerificationSession,
  endSignupVerificationSession,
} from "@/lib/signup-verification-session";
import { supabase } from "@/lib/supabase";

export async function signUp(
  email: string,
  password: string,
  fullName: string,
) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) throw error;
  return data;
}

export async function verifySignupCode(email: string, code: string) {
  beginSignupVerificationSession();

  try {
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: "email",
    });

    if (error) throw error;

    // OTP verification creates a session. Clear it locally so the user
    // must manually sign in with their email and password.
    await supabase.auth.signOut({ scope: "local" });
  } finally {
    endSignupVerificationSession();
  }
}

export async function resendSignupCode(email: string) {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.trim().toLowerCase(),
  });

  if (error) throw error;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function resetPassword(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
  );

  if (error) throw error;
}

export async function verifyResetCode(email: string, code: string) {
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code.trim(),
    type: "recovery",
  });

  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) throw error;
}

// Tidak melempar ralat: signOut tempatan membuang session tempatan walaupun panggilan
// rangkaian gagal (auth-js 2.118), jadi pemanggil boleh terus bergerak.
export async function cancelPasswordRecovery() {
  await supabase.auth.signOut({ scope: "local" });
}
