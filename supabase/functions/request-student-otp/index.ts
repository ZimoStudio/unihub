import { admin, getUser, hashCode, json } from "../_shared/student.ts";

const OTP_TTL_MS = 10 * 60 * 1000;
const COOLDOWN_MS = 60 * 1000;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 5;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const user = await getUser(req);
  if (!user) return json({ error: "Unauthorized" }, 401);

  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Enter a valid email" }, 400);
  }

  // DEV_ALLOWED_EMAIL ialah pengecualian untuk ujian sahaja (padam sebelum launch)
  const devEmail = Deno.env.get("DEV_ALLOWED_EMAIL")?.trim().toLowerCase();
  if (email !== devEmail) {
    const domain = email.split("@")[1];
    const { data: allowed, error } = await admin
      .from("allowed_domains")
      .select("domain")
      .eq("domain", domain)
      .maybeSingle();
    if (error) return json({ error: "Something went wrong" }, 500);
    if (!allowed)
      return json({ error: "Use your university student email" }, 400);
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("is_student_verified")
    .eq("id", user.id)
    .single();
  if (profile?.is_student_verified)
    return json({ error: "Already verified" }, 409);

  const { data: taken } = await admin
    .from("profiles")
    .select("id")
    .eq("student_email", email)
    .neq("id", user.id)
    .limit(1);
  if (taken?.length)
    return json(
      { error: "This email is already used by another account" },
      409,
    );

  // Had hantar semula: 1 minit antara hantaran, maksimum 5 sejam
  const { data: existing } = await admin
    .from("student_verifications")
    .select("sent_count, last_sent_at")
    .eq("user_id", user.id)
    .maybeSingle();

  const now = Date.now();
  let sentCount = 1;
  if (existing) {
    const last = new Date(existing.last_sent_at).getTime();
    if (now - last < COOLDOWN_MS) {
      return json(
        { error: "Please wait a minute before requesting another code" },
        429,
      );
    }
    sentCount = now - last > WINDOW_MS ? 1 : existing.sent_count + 1;
    if (sentCount > MAX_SENDS_PER_WINDOW) {
      return json({ error: "Too many requests. Try again later" }, 429);
    }
  }

  const code = String(
    crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000,
  ).padStart(6, "0");

  const { error: saveError } = await admin
    .from("student_verifications")
    .upsert({
      user_id: user.id,
      email,
      code_hash: await hashCode(user.id, code),
      attempts: 0,
      sent_count: sentCount,
      last_sent_at: new Date(now).toISOString(),
      expires_at: new Date(now + OTP_TTL_MS).toISOString(),
    });
  if (saveError) return json({ error: "Something went wrong" }, 500);

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: Deno.env.get("RESEND_FROM") ?? "UniHub <onboarding@resend.dev>",
      to: [email],
      subject: "Your UniHub verification code",
      text: `Your UniHub verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
    }),
  });
  if (!res.ok) {
    console.error("Resend error", res.status, await res.text());
    // Padam rekod supaya pengguna boleh cuba semula tanpa menunggu cooldown
    await admin.from("student_verifications").delete().eq("user_id", user.id);
    return json({ error: "Could not send the email. Try again later" }, 502);
  }

  return json({ ok: true });
});
