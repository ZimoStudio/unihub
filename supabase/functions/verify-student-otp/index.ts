import {
  admin,
  getUser,
  hashCode,
  json,
  safeEqual,
} from "../_shared/student.ts";

const STUDENT_DOMAIN = "student.uitm.edu.my";
const MAX_ATTEMPTS = 5;

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const user = await getUser(req);

  if (!user) {
    return json({ error: "Unauthorized" }, 401);
  }

  const body = await req.json().catch(() => ({}));
  const code = String(body.code ?? "").trim();

  if (!/^\d{6}$/.test(code)) {
    return json({ error: "Enter the 6-digit code" }, 400);
  }

  // Dapatkan OTP pengguna.
  const { data: row, error: rowError } = await admin
    .from("student_verifications")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (rowError) {
    console.error("OTP lookup error:", rowError);
    return json({ error: "Something went wrong" }, 500);
  }

  if (!row) {
    return json({ error: "Request a new code first" }, 400);
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return json({ error: "Code expired. Request a new one" }, 400);
  }

  if (row.attempts >= MAX_ATTEMPTS) {
    return json({ error: "Too many wrong attempts. Request a new code" }, 429);
  }

  // Pastikan email masih menggunakan domain UiTM.
  const email = String(row.email ?? "")
    .trim()
    .toLowerCase();
  const domain = email.split("@")[1];

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || domain !== STUDENT_DOMAIN) {
    console.error("Invalid student email domain in OTP record");

    await admin.from("student_verifications").delete().eq("user_id", user.id);

    return json({ error: "Invalid student email. Request a new code" }, 400);
  }

  // Semak semula domain dalam database.
  const { data: uni, error: domainError } = await admin
    .from("allowed_domains")
    .select("university_name")
    .eq("domain", STUDENT_DOMAIN)
    .maybeSingle();

  if (domainError) {
    console.error("Domain lookup error:", domainError);
    return json({ error: "Something went wrong" }, 500);
  }

  if (!uni) {
    return json({ error: "Student email domain is unavailable" }, 400);
  }

  // Compare-and-set: hanya satu percubaan serentak boleh diterima.
  const { data: bumped, error: attemptError } = await admin
    .from("student_verifications")
    .update({ attempts: row.attempts + 1 })
    .eq("user_id", user.id)
    .eq("attempts", row.attempts)
    .select("user_id");

  if (attemptError) {
    console.error("OTP attempt update error:", attemptError);
    return json({ error: "Something went wrong" }, 500);
  }

  if (!bumped?.length) {
    return json({ error: "Please try again" }, 409);
  }

  // Bandingkan hash OTP.
  const submittedHash = await hashCode(user.id, code);

  if (!safeEqual(submittedHash, row.code_hash)) {
    const remaining = Math.max(0, MAX_ATTEMPTS - row.attempts - 1);

    return json({ error: `Wrong code. ${remaining} attempts left` }, 400);
  }

  // Kemas kini profil selepas OTP sah.
  const { error: profileError } = await admin
    .from("profiles")
    .update({
      is_student_verified: true,
      student_email: email,
      university: uni.university_name,
    })
    .eq("id", user.id);

  if (profileError) {
    console.error("Profile verification error:", profileError);

    if (profileError.code === "23505") {
      return json(
        { error: "This email is already used by another account" },
        409,
      );
    }

    return json({ error: "Something went wrong" }, 500);
  }

  // Padam OTP selepas pengesahan berjaya.
  const { error: deleteError } = await admin
    .from("student_verifications")
    .delete()
    .eq("user_id", user.id);

  if (deleteError) {
    // Profil sudah disahkan; jangan laporkan pengesahan sebagai gagal.
    console.error("OTP cleanup error:", deleteError);
  }

  return json({ ok: true });
});
