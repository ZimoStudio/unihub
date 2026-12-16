import { supabase } from "@/lib/supabase";
import { FunctionsHttpError } from "@supabase/supabase-js";

// Mesej ralat daripada Edge Function (sudah mesra pengguna)
export class StudentApiError extends Error {}

async function call(name: string, body: Record<string, unknown>) {
  const { error } = await supabase.functions.invoke(name, { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      throw new StudentApiError(payload?.error ?? "Something went wrong");
    }
    throw error;
  }
}

export const requestStudentOtp = (email: string) =>
  call("request-student-otp", { email });
export const verifyStudentOtp = (code: string) =>
  call("verify-student-otp", { code });
