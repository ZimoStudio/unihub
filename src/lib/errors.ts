export function getAuthErrorMessage(error: unknown): string {
  const raw =
    typeof error === "object" && error && "message" in error
      ? String((error as { message: unknown }).message)
      : String(error ?? "");

  const msg = raw.toLowerCase();

  if (
    msg.includes("network request failed") ||
    msg.includes("failed to fetch")
  ) {
    return "Tiada sambungan internet";
  }
  if (msg.includes("invalid login credentials")) {
    return "Email atau password salah";
  }
  if (
    msg.includes("user already registered") ||
    msg.includes("already been registered")
  ) {
    return "Email ni dah didaftarkan";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Terlalu banyak percubaan, cuba lagi sebentar";
  }
  if (msg.includes("email not confirmed")) {
    return "Sila sahkan email kau dahulu";
  }
  if (msg.includes("password should be at least")) {
    return "Password terlalu pendek";
  }
  if (
    msg.includes("unable to validate email") ||
    msg.includes("invalid email")
  ) {
    return "Format email tak sah";
  }
  if (msg.includes("database error saving new user")) {
    return "Pendaftaran gagal, cuba lagi sebentar";
  }

  return "Sesuatu tak kena, cuba lagi";
}
