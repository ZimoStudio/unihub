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
    return "No internet connection";
  }
  if (msg.includes("invalid login credentials")) {
    return "Incorrect email or password";
  }
  if (
    msg.includes("user already registered") ||
    msg.includes("already been registered")
  ) {
    return "This email is already registered";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Too many attempts. Please try again shortly";
  }
  if (msg.includes("email not confirmed")) {
    return "Please verify your email first";
  }
  if (msg.includes("password should be at least")) {
    return "Password is too short";
  }
  if (
    msg.includes("unable to validate email") ||
    msg.includes("invalid email")
  ) {
    return "Invalid email format";
  }
  if (msg.includes("database error saving new user")) {
    return "Sign up failed. Please try again shortly";
  }
  if (
    msg.includes("exceeded the maximum allowed size") ||
    msg.includes("payload too large")
  ) {
    return "Photo is too large";
  }
  if (msg.includes("mime type") || msg.includes("not supported")) {
    return "Unsupported image type (use JPG, PNG or WebP)";
  }
  if (
    msg.includes("row-level security") ||
    msg.includes("violates row-level")
  ) {
    return "You don't have permission to do this";
  }

  return "Something went wrong. Please try again";
}
