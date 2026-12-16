import {
    admin,
    getUser,
    hashCode,
    json,
    safeEqual,
} from "../_shared/student.ts";

const MAX_ATTEMPTS = 5;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const user = await getUser(req);
  if (!user) return json({ error: "Unauthorized" }, 401);

  const body = await req.json().catch(() => ({}));
  const code = String(body.code ?? "").trim();
  if (!/^\d{6}$/.test(code))
    return json({ error: "Enter the 6-digit code" }, 400);

  const { data: row } = await admin
    .from("student_verifications")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!row) return json({ error: "Request a new code first" }, 400);
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return json({ error: "Code expired. Request a new one" }, 400);
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    return json({ error: "Too many wrong attempts. Request a new code" }, 429);
  }

  // Compare-and-set: tekaan serentak tak boleh memintas had percubaan
  const { data: bumped } = await admin
    .from("student_verifications")
    .update({ attempts: row.attempts + 1 })
    .eq("user_id", user.id)
    .eq("attempts", row.attempts)
    .select("user_id");
  if (!bumped?.length) return json({ error: "Please try again" }, 409);

  if (!safeEqual(await hashCode(user.id, code), row.code_hash)) {
    return json(
      { error: `Wrong code. ${MAX_ATTEMPTS - row.attempts - 1} attempts left` },
      400,
    );
  }

  const domain = row.email.split("@")[1];
  const { data: uni } = await admin
    .from("allowed_domains")
    .select("university_name")
    .eq("domain", domain)
    .maybeSingle();

  const { error } = await admin
    .from("profiles")
    .update({
      is_student_verified: true,
      student_email: row.email,
      university: uni?.university_name ?? null,
    })
    .eq("id", user.id);
  if (error) {
    const duplicate = error.code === "23505";
    return json(
      {
        error: duplicate
          ? "This email is already used by another account"
          : "Something went wrong",
      },
      duplicate ? 409 : 500,
    );
  }

  await admin.from("student_verifications").delete().eq("user_id", user.id);
  return json({ ok: true });
});
