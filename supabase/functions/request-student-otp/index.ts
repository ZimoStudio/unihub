import nodemailer from "npm:nodemailer@^7";
import { admin, getUser, hashCode, json } from "../_shared/student.ts";

const STUDENT_DOMAIN = "student.uitm.edu.my";

const OTP_TTL_MS = 10 * 60 * 1000;
const COOLDOWN_MS = 60 * 1000;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 5;

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const user = await getUser(req);

  if (!user) {
    return json({ error: "Unauthorized" }, 401);
  }

  const body = await req.json().catch(() => ({}));

  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Enter a valid email" }, 400);
  }

  const domain = email.split("@")[1];

  if (domain !== STUDENT_DOMAIN) {
    return json({ error: "Use your UiTM student email" }, 400);
  }

  // Pastikan domain UiTM memang didaftarkan.
  const { data: allowed, error: domainError } = await admin
    .from("allowed_domains")
    .select("domain")
    .eq("domain", STUDENT_DOMAIN)
    .maybeSingle();

  if (domainError) {
    console.error("Domain lookup error:", domainError);
    return json({ error: "Something went wrong" }, 500);
  }

  if (!allowed) {
    return json({ error: "Student email domain is unavailable" }, 500);
  }

  // Semak profil dan email UiTM semasa.
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("is_student_verified, student_email")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Profile lookup error:", profileError);
    return json({ error: "Something went wrong" }, 500);
  }

  if (!profile) {
    return json({ error: "Profile not found" }, 404);
  }

  // Tidak perlu OTP jika email ini sudah disahkan.
  const currentEmail = String(profile.student_email ?? "")
    .trim()
    .toLowerCase();

  if (profile.is_student_verified && currentEmail === email) {
    return json({ error: "This is already your verified student email" }, 409);
  }

  // Semak sama ada email sudah digunakan akaun lain.
  const { data: taken, error: takenError } = await admin
    .from("profiles")
    .select("id")
    .eq("student_email", email)
    .neq("id", user.id)
    .limit(1);

  if (takenError) {
    console.error("Student email lookup error:", takenError);
    return json({ error: "Something went wrong" }, 500);
  }

  if (taken?.length) {
    return json(
      { error: "This email is already used by another account" },
      409,
    );
  }

  // Semak had penghantaran OTP.
  const { data: existing, error: existingError } = await admin
    .from("student_verifications")
    .select("sent_count, last_sent_at, window_started_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingError) {
    console.error("OTP lookup error:", existingError);
    return json({ error: "Something went wrong" }, 500);
  }

  const now = Date.now();

  let sentCount = 1;
  let windowStartedAt = new Date(now).toISOString();

  if (existing) {
    const lastSent = new Date(existing.last_sent_at).getTime();

    if (now - lastSent < COOLDOWN_MS) {
      return json(
        { error: "Please wait a minute before requesting another code" },
        429,
      );
    }

    const windowStart = new Date(existing.window_started_at).getTime();

    if (now - windowStart < WINDOW_MS) {
      sentCount = existing.sent_count + 1;
      windowStartedAt = existing.window_started_at;
    }

    if (sentCount > MAX_SENDS_PER_WINDOW) {
      return json({ error: "Too many requests. Try again later" }, 429);
    }
  }

  // Gmail SMTP configuration.
  const host = Deno.env.get("GMAIL_SMTP_HOST");
  const port = Number(Deno.env.get("GMAIL_SMTP_PORT"));
  const smtpUser = Deno.env.get("GMAIL_SMTP_USER");
  const smtpPassword = Deno.env.get("GMAIL_SMTP_PASSWORD");

  if (!host || !port || !smtpUser || !smtpPassword) {
    console.error("Missing Gmail SMTP environment variables");
    return json({ error: "Email service is not configured" }, 500);
  }

  // Jana OTP 6 digit.
  const random = crypto.getRandomValues(new Uint32Array(1))[0];
  const code = String(random % 1_000_000).padStart(6, "0");

  const { error: saveError } = await admin
    .from("student_verifications")
    .upsert({
      user_id: user.id,
      email,
      code_hash: await hashCode(user.id, code),
      attempts: 0,
      sent_count: sentCount,
      window_started_at: windowStartedAt,
      last_sent_at: new Date(now).toISOString(),
      expires_at: new Date(now + OTP_TTL_MS).toISOString(),
    });

  if (saveError) {
    console.error("OTP save error:", saveError);
    return json({ error: "Something went wrong" }, 500);
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user: smtpUser,
      pass: smtpPassword,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    await transporter.sendMail({
      from: {
        name: "UniHub",
        address: smtpUser,
      },
      to: email,
      subject: "Your UniHub verification code",
      text: `Your UniHub verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      html: `
        <div style="font-family:Arial,sans-serif;padding:24px;color:#222">
          <h2>UniHub Student Verification</h2>
          <p>Your student verification code is:</p>
          <h1 style="letter-spacing:8px;font-size:32px">${code}</h1>
          <p>This code expires in <strong>10 minutes</strong>.</p>
          <p>If you did not request this code, you can ignore this email.</p>
          <p>Thank you,<br>UniHub Team</p>
        </div>
      `,
    });

    console.log("Student OTP email sent successfully");

    return json({ ok: true });
  } catch (error) {
    console.error("Gmail SMTP send error:", error);

    await admin.from("student_verifications").delete().eq("user_id", user.id);

    return json({ error: "Could not send the email. Try again later" }, 502);
  } finally {
    transporter.close();
  }
});
