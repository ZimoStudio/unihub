import { createClient } from "@supabase/supabase-js";

const URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;

const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || !KEY) {
  throw new Error("Missing Supabase credentials.");
}

const supabase = createClient(URL, KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const targets = new Map(
  Array.from({ length: 25 }, (_, i) => {
    const number = String(i + 1).padStart(3, "0");
    return [`testuser${number}@example.com`, `TEST USER ${number}`];
  }),
);

const matched = [];

for (let page = 1; ; page++) {
  const { data, error } = await supabase.auth.admin.listUsers({
    page,
    perPage: 1000,
  });

  if (error) throw error;

  for (const user of data.users) {
    const email = user.email?.toLowerCase();
    const expectedName = targets.get(email);

    if (
      expectedName &&
      user.user_metadata?.is_test_user === true &&
      user.user_metadata?.full_name === expectedName
    ) {
      matched.push({
        id: user.id,
        email,
        fullName: expectedName,
      });
    }
  }

  if (data.users.length < 1000) break;
}

console.log(`Matched test accounts: ${matched.length}`);

for (const user of matched) {
  console.log(`MATCHED: ${user.fullName} (${user.email})`);
}

if (process.env.CONFIRM_DELETE_TEST_USERS !== "YES") {
  console.log("\nDRY RUN ONLY. No accounts were deleted.");
  console.log("Review the list before confirming deletion.");
  process.exit(0);
}

if (matched.length !== 25) {
  throw new Error("Expected exactly 25 matching accounts. Aborting deletion.");
}

for (const user of matched) {
  const { error: profileError } = await supabase
    .from("profiles")
    .delete()
    .eq("id", user.id)
    .eq("full_name", user.fullName);

  if (profileError) {
    throw new Error(
      `Profile deletion failed for ${user.email}: ${profileError.message}`,
    );
  }

  const { error: authError } = await supabase.auth.admin.deleteUser(user.id);

  if (authError) {
    throw new Error(
      `Auth deletion failed for ${user.email}: ${authError.message}`,
    );
  }

  console.log(`DELETED: ${user.email}`);
}

console.log("\nTest account cleanup completed.");
